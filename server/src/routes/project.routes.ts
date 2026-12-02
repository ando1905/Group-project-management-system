import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { PROJECT_PRESETS, type ProjectTypeKey } from '../config/presets.js';
import { prisma } from '../lib/prisma.js';
import {
  extractInviteCode,
  generateInviteCode,
  getDefaultProject,
} from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';

export const projectRouter = Router();

const kanbanLabelsSchema = z.object({
  BACKLOG: z.string().min(1).max(60),
  TODO: z.string().min(1).max(60),
  IN_PROGRESS: z.string().min(1).max(60),
  IN_REVIEW: z.string().min(1).max(60),
  DONE: z.string().min(1).max(60),
});

const recommendedToolSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.enum(['AI', 'DEV', 'DESIGN', 'RESEARCH', 'OTHER']),
});

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Tên dự án tối thiểu 2 ký tự').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  projectType: z.enum(['SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM']).optional().default('SOFTWARE'),
});

const joinProjectSchema = z.object({
  inviteCodeOrLink: z.string().trim().min(4, 'Vui lòng nhập link hoặc mã mời dự án'),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  projectType: z.enum(['SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM']).optional(),
  kanbanLabels: kanbanLabelsSchema.optional(),
  recommendedTools: z.array(recommendedToolSchema).optional(),
  aiContextNote: z.string().max(1000).optional(),
  reminderLeadDays: z.number().int().min(1).max(30).optional(),
});

const updateMyPreferencesSchema = z.object({
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  notes: z.string().max(2000).optional(),
  isCompleted: z.boolean().optional(),
});

// List all projects the current user belongs to
projectRouter.get(
  '/projects',
  requireAuth,
  asyncHandler(async (req, res) => {
    const memberships = await prisma.projectMember.findMany({
      where: { userId: req.user!.id },
      include: {
        project: {
          include: {
            _count: { select: { members: true, tasks: true, milestones: true } },
            tasks: { select: { status: true, dueDate: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const now = new Date();
    const result = memberships.map((m) => {
      const totalTasks = m.project.tasks.length;
      const doneTasks = m.project.tasks.filter((t) => t.status === 'DONE').length;
      const overdueTasks = m.project.tasks.filter(
        (t) => t.status !== 'DONE' && t.dueDate !== null && t.dueDate < now
      ).length;
      return {
        id: m.project.id,
        name: m.project.name,
        description: m.project.description,
        projectType: m.project.projectType,
        inviteCode: m.project.inviteCode,
        myRole: m.role,
        myPriority: m.priority,
        myDueDate: m.dueDate,
        myNotes: m.notes,
        myIsCompleted: m.isCompleted,
        memberCount: m.project._count.members,
        milestoneCount: m.project._count.milestones,
        totalTasks,
        doneTasks,
        overdueTasks,
        progressPercent: totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100),
        joinedAt: m.joinedAt,
      };
    });

    res.json(result);
  })
);

// Aggregate all upcoming & overdue deadlines across ALL projects the user belongs to
projectRouter.get(
  '/projects/my-deadlines',
  requireAuth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const memberships = await prisma.projectMember.findMany({
      where: { userId: req.user!.id },
      include: {
        project: { select: { id: true, name: true, projectType: true } },
      },
    });

    const projectIds = memberships.map((m) => m.projectId);
    const myTasks =
      projectIds.length === 0
        ? []
        : await prisma.task.findMany({
            where: {
              projectId: { in: projectIds },
              assigneeId: req.user!.id,
              status: { not: 'DONE' },
              dueDate: { not: null },
            },
            include: {
              project: { select: { id: true, name: true, projectType: true } },
            },
            orderBy: { dueDate: 'asc' },
          });

    const classify = (due: Date): 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'LATER' => {
      if (due.getTime() < now.getTime()) return 'OVERDUE';
      if (due.getTime() <= endOfToday.getTime()) return 'TODAY';
      if (due.getTime() <= inThreeDays.getTime()) return 'UPCOMING';
      return 'LATER';
    };

    const projectItems = memberships
      .filter((m) => !m.isCompleted && m.dueDate)
      .map((m) => ({
        id: `proj-${m.projectId}`,
        kind: 'PROJECT' as const,
        projectId: m.projectId,
        projectName: m.project.name,
        title: `Hạn dự án: ${m.project.name}`,
        dueDate: m.dueDate!,
        bucket: classify(m.dueDate!),
      }));

    const taskItems = myTasks.map((t) => ({
      id: t.id,
      kind: 'TASK' as const,
      projectId: t.projectId,
      projectName: t.project.name,
      title: t.title,
      dueDate: t.dueDate!,
      bucket: classify(t.dueDate!),
    }));

    const items = [...projectItems, ...taskItems].sort(
      (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
    );

    res.json({
      total: items.length,
      overdueCount: items.filter((i) => i.bucket === 'OVERDUE').length,
      upcomingCount: items.filter((i) => i.bucket === 'TODAY' || i.bucket === 'UPCOMING').length,
      items,
    });
  })
);

// Update personal priority, deadline, notes, and completed state for a project
projectRouter.patch(
  '/projects/:id/my-preferences',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const body = updateMyPreferencesSchema.parse(req.body);

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!existing) {
      throw new AppError(403, 'NOT_PROJECT_MEMBER', 'Bạn chưa tham gia dự án này');
    }

    const updated = await prisma.projectMember.update({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
      data: {
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.dueDate !== undefined
          ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
          : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.isCompleted !== undefined ? { isCompleted: body.isCompleted } : {}),
      },
    });

    res.json({
      projectId,
      myPriority: updated.priority,
      myDueDate: updated.dueDate,
      myNotes: updated.notes,
      myIsCompleted: updated.isCompleted,
    });
  })
);

// Create a new project (creator automatically becomes LEADER)
projectRouter.post(
  '/projects',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createProjectSchema.parse(req.body);
    const preset = PROJECT_PRESETS[body.projectType];

    const created = await prisma.$transaction(async (tx) => {
      let inviteCode = generateInviteCode();
      while (await tx.project.findUnique({ where: { inviteCode } })) {
        inviteCode = generateInviteCode();
      }

      const project = await tx.project.create({
        data: {
          name: body.name,
          description: body.description,
          inviteCode,
          projectType: body.projectType,
          kanbanLabels: preset.kanbanLabels as unknown as Prisma.InputJsonValue,
          recommendedTools: preset.recommendedTools as unknown as Prisma.InputJsonValue,
          aiContextNote: preset.aiContextNote,
          reminderLeadDays: 3,
        },
      });

      await tx.projectMember.create({
        data: {
          projectId: project.id,
          userId: req.user!.id,
          role: 'LEADER',
        },
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: project.id,
        action: 'PROJECT_CREATED',
        summary: `${req.user!.name} đã tạo dự án mới "${project.name}" (${preset.label})`,
        metadata: { projectType: body.projectType },
      });

      return project;
    });

    res.status(201).json({ ...created, myRole: 'LEADER' });
  })
);

// Join a project via Invite Link or Invite Code
projectRouter.post(
  '/projects/join',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { inviteCodeOrLink } = joinProjectSchema.parse(req.body);
    const code = extractInviteCode(inviteCodeOrLink);
    if (!code) {
      throw new AppError(400, 'INVALID_INVITE', 'Link hoặc mã mời dự án không hợp lệ');
    }

    const project = await prisma.project.findUnique({
      where: { inviteCode: code },
    });
    if (!project) {
      throw new AppError(404, 'INVITE_NOT_FOUND', 'Không tìm thấy dự án với link/mã mời này');
    }

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: req.user!.id } },
    });

    if (existing) {
      res.json({ alreadyMember: true, role: existing.role, project });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.projectMember.create({
        data: {
          projectId: project.id,
          userId: req.user!.id,
          role: 'MEMBER',
        },
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: project.id,
        action: 'MEMBER_JOINED',
        summary: `${req.user!.name} đã tham gia dự án qua link mời`,
      });
    });

    res.status(201).json({ alreadyMember: false, role: 'MEMBER', project });
  })
);

// Regenerate invite code (Leader of the project only)
projectRouter.post(
  '/projects/:id/regenerate-invite',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!membership || membership.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng của dự án mới có quyền tạo lại link mời');
    }

    let inviteCode = generateInviteCode();
    while (await prisma.project.findUnique({ where: { inviteCode } })) {
      inviteCode = generateInviteCode();
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: { inviteCode },
    });

    res.json({ inviteCode: updated.inviteCode });
  })
);

const updateMemberRoleSchema = z.object({
  role: z.enum(['LEADER', 'MEMBER']),
});

// Change a member's role inside a project (Leader only; blocks demoting the last Leader)
projectRouter.patch(
  '/projects/:id/members/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const targetUserId = String(req.params.userId);
    const { role } = updateMemberRoleSchema.parse(req.body);

    const actorMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!actorMembership || actorMembership.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng của dự án mới có quyền đổi vai trò');
    }

    const targetMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: targetUserId } },
      include: { user: { select: { name: true } } },
    });
    if (!targetMembership) {
      throw new AppError(404, 'MEMBER_NOT_FOUND', 'Không tìm thấy thành viên trong dự án');
    }

    if (targetMembership.role === 'LEADER' && role === 'MEMBER') {
      const leaderCount = await prisma.projectMember.count({
        where: { projectId, role: 'LEADER' },
      });
      if (leaderCount <= 1) {
        throw new AppError(
          400,
          'LAST_LEADER',
          'Dự án phải có ít nhất 1 Nhóm trưởng. Hãy chuyển quyền cho thành viên khác trước.'
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.projectMember.update({
        where: { projectId_userId: { projectId, userId: targetUserId } },
        data: { role },
      });
      await logActivity(tx, {
        projectId,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: projectId,
        action: 'MEMBER_ROLE_UPDATED',
        summary: `${req.user!.name} đổi vai trò của ${targetMembership.user.name} thành ${
          role === 'LEADER' ? 'Nhóm trưởng' : 'Thành viên'
        }`,
        metadata: { targetUserId, role },
      });
      return m;
    });

    res.json(updated);
  })
);

// Remove a member from a project (Leader only; cannot remove the last Leader)
projectRouter.delete(
  '/projects/:id/members/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const targetUserId = String(req.params.userId);

    const actorMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!actorMembership || actorMembership.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng của dự án mới có quyền xóa thành viên');
    }

    const targetMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: targetUserId } },
      include: { user: { select: { name: true } } },
    });
    if (!targetMembership) {
      throw new AppError(404, 'MEMBER_NOT_FOUND', 'Không tìm thấy thành viên trong dự án');
    }

    if (targetMembership.role === 'LEADER') {
      const leaderCount = await prisma.projectMember.count({
        where: { projectId, role: 'LEADER' },
      });
      if (leaderCount <= 1) {
        throw new AppError(
          400,
          'LAST_LEADER',
          'Không thể xóa Nhóm trưởng duy nhất của dự án'
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      // Unassign tasks owned by removed member in this project
      await tx.task.updateMany({
        where: { projectId, assigneeId: targetUserId },
        data: { assigneeId: null },
      });
      await tx.projectMember.delete({
        where: { projectId_userId: { projectId, userId: targetUserId } },
      });
      await logActivity(tx, {
        projectId,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: projectId,
        action: 'MEMBER_REMOVED',
        summary: `${req.user!.name} đã xóa ${targetMembership.user.name} khỏi dự án`,
        metadata: { targetUserId },
      });
    });

    res.json({ removed: true });
  })
);

// Leave a project (any member; blocked if sole LEADER)
projectRouter.post(
  '/projects/:id/leave',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!membership) {
      throw new AppError(404, 'NOT_PROJECT_MEMBER', 'Bạn không thuộc dự án này');
    }

    if (membership.role === 'LEADER') {
      const leaderCount = await prisma.projectMember.count({
        where: { projectId, role: 'LEADER' },
      });
      if (leaderCount <= 1) {
        throw new AppError(
          400,
          'LAST_LEADER',
          'Bạn là Nhóm trưởng duy nhất. Hãy chuyển quyền Nhóm trưởng cho người khác trước khi rời, hoặc xóa dự án.'
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { projectId, assigneeId: req.user!.id },
        data: { assigneeId: null },
      });
      await tx.projectMember.delete({
        where: { projectId_userId: { projectId, userId: req.user!.id } },
      });
      await logActivity(tx, {
        projectId,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: projectId,
        action: 'MEMBER_LEFT',
        summary: `${req.user!.name} đã rời khỏi dự án`,
      });
    });

    res.json({ left: true });
  })
);

// Delete a project (Leader of that project only)
projectRouter.delete(
  '/projects/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    if (!membership || membership.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng của dự án mới có quyền xóa dự án');
    }

    await prisma.project.delete({ where: { id: projectId } });
    res.json({ deleted: true });
  })
);

// Active project endpoints
projectRouter.get(
  '/project',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: req.user!.id } },
    });
    res.json({
      ...project,
      myRole: membership?.role ?? req.user!.role,
    });
  })
);

projectRouter.get(
  '/project/presets',
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json(Object.values(PROJECT_PRESETS));
  })
);

projectRouter.patch(
  '/project',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = updateProjectSchema.parse(req.body);
    const current = await getDefaultProject(req);

    const nextType: ProjectTypeKey = body.projectType ?? current.projectType;
    const preset = PROJECT_PRESETS[nextType];

    const switchingPreset = body.projectType && body.projectType !== current.projectType;
    const nextKanbanLabels =
      body.kanbanLabels ??
      (switchingPreset && nextType !== 'CUSTOM' ? preset.kanbanLabels : (current.kanbanLabels as object));
    const nextRecommendedTools =
      body.recommendedTools ??
      (switchingPreset && nextType !== 'CUSTOM'
        ? preset.recommendedTools
        : (current.recommendedTools as object[]));
    const nextAiContextNote =
      body.aiContextNote ??
      (switchingPreset && nextType !== 'CUSTOM' ? preset.aiContextNote : current.aiContextNote);

    const updated = await prisma.$transaction(async (tx) => {
      const proj = await tx.project.update({
        where: { id: current.id },
        data: {
          name: body.name ?? current.name,
          description: body.description ?? current.description,
          projectType: nextType,
          kanbanLabels: nextKanbanLabels as unknown as Prisma.InputJsonValue,
          recommendedTools: nextRecommendedTools as unknown as Prisma.InputJsonValue,
          aiContextNote: nextAiContextNote,
          reminderLeadDays: body.reminderLeadDays ?? current.reminderLeadDays,
        },
      });

      await logActivity(tx, {
        projectId: proj.id,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: proj.id,
        action: 'PROJECT_PRESET_UPDATED',
        summary: `${req.user!.name} cập nhật cài đặt dự án (${preset.label})`,
        metadata: {
          fromType: current.projectType,
          toType: nextType,
          reminderLeadDays: proj.reminderLeadDays,
        },
      });

      return proj;
    });

    res.json({ ...updated, myRole: 'LEADER' });
  })
);
