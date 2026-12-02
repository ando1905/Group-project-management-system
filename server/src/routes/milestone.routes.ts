import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';

export const milestoneRouter = Router();

const createMilestoneSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(''),
  startDate: z.string().datetime().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  status: z.enum(['PLANNED', 'ACTIVE', 'COMPLETED']).optional().default('PLANNED'),
});

const updateMilestoneSchema = createMilestoneSchema.partial();

milestoneRouter.get(
  '/milestones',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const milestones = await prisma.milestone.findMany({
      where: { projectId: project.id },
      include: {
        tasks: {
          select: { id: true, status: true, dueDate: true },
        },
      },
      orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
    });

    const now = new Date();
    const result = milestones.map(({ tasks, ...m }) => {
      const totalTasks = tasks.length;
      const doneTasks = tasks.filter((t) => t.status === 'DONE').length;
      const overdueTasks = tasks.filter(
        (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < now
      ).length;
      const progressPercent =
        totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

      return {
        ...m,
        totalTasks,
        doneTasks,
        overdueTasks,
        progressPercent,
      };
    });

    res.json(result);
  })
);

milestoneRouter.post(
  '/milestones',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = createMilestoneSchema.parse(req.body);
    const project = await getDefaultProject(req);

    const milestone = await prisma.$transaction(async (tx) => {
      const created = await tx.milestone.create({
        data: {
          projectId: project.id,
          title: body.title,
          description: body.description,
          startDate: body.startDate ? new Date(body.startDate) : null,
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
          status: body.status,
        },
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'MILESTONE',
        entityId: created.id,
        action: 'MILESTONE_CREATED',
        summary: `${req.user!.name} tạo Milestone: ${created.title}`,
        metadata: { status: created.status, dueDate: created.dueDate },
      });

      return created;
    });

    res.status(201).json(milestone);
  })
);

milestoneRouter.patch(
  '/milestones/:id',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = updateMilestoneSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.milestone.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', 'Không tìm thấy Milestone');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const milestone = await tx.milestone.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.startDate !== undefined
            ? { startDate: body.startDate ? new Date(body.startDate) : null }
            : {}),
          ...(body.dueDate !== undefined
            ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
            : {}),
        },
      });

      await logActivity(tx, {
        projectId: existing.projectId,
        actorId: req.user!.id,
        entityType: 'MILESTONE',
        entityId: milestone.id,
        action: 'MILESTONE_UPDATED',
        summary: `${req.user!.name} cập nhật Milestone: ${milestone.title}`,
        metadata: { status: milestone.status },
      });

      return milestone;
    });

    res.json(updated);
  })
);

milestoneRouter.delete(
  '/milestones/:id',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.milestone.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', 'Không tìm thấy Milestone');
    }

    await prisma.milestone.delete({ where: { id } });
    res.json({ deleted: true });
  })
);
