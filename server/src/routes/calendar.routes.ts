import { Router } from 'express';
import { z } from 'zod';
import { buildIcsFeed } from '../lib/ics.js';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';
import { getCalendarData, getRemindersForUser } from '../services/reminder.service.js';

export const calendarRouter = Router();

const createReminderSchema = z.object({
  taskId: z.string().uuid(),
  recipientId: z.string().uuid(),
  message: z.string().min(1).max(1000),
});

calendarRouter.get(
  '/calendar',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const scope = req.query.scope === 'mine' ? 'mine' : 'team';
    const milestoneId =
      typeof req.query.milestoneId === 'string' && req.query.milestoneId
        ? req.query.milestoneId
        : undefined;
    const month =
      typeof req.query.month === 'string' && req.query.month
        ? req.query.month
        : undefined;

    const data = await getCalendarData(
      project.id,
      project.reminderLeadDays,
      req.user!,
      { scope, milestoneId, month }
    );
    res.json(data);
  })
);

calendarRouter.get(
  '/calendar/export.ics',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const scope = req.query.scope === 'mine' ? 'mine' : 'team';

    const data = await getCalendarData(
      project.id,
      project.reminderLeadDays,
      req.user!,
      { scope }
    );

    const ics = buildIcsFeed(
      `${project.name} (${scope === 'mine' ? 'Cá nhân' : 'Toàn nhóm'})`,
      data.events.map((e) => ({
        id: e.id,
        title: e.title,
        dueDate: e.dueDate,
        category: e.kind,
        description: e.assignee ? `Phụ trách: ${e.assignee.name}` : undefined,
      }))
    );

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="deadlines-${scope}.ics"`
    );
    res.send(ics);
  })
);

calendarRouter.get(
  '/reminders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const data = await getRemindersForUser(
      project.id,
      project.reminderLeadDays,
      req.user!
    );
    res.json(data);
  })
);

calendarRouter.post(
  '/reminders',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = createReminderSchema.parse(req.body);
    const project = await getDefaultProject(req);

    const [task, recipientMembership] = await Promise.all([
      prisma.task.findFirst({ where: { id: body.taskId, projectId: project.id } }),
      prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: project.id, userId: body.recipientId },
        },
        include: { user: true },
      }),
    ]);

    if (!task) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc trong dự án này');
    }
    if (!recipientMembership) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Thành viên nhận nhắc nhở không thuộc dự án này');
    }
    const recipient = recipientMembership.user;

    const reminder = await prisma.$transaction(async (tx) => {
      const created = await tx.reminder.create({
        data: {
          projectId: project.id,
          taskId: task.id,
          senderId: req.user!.id,
          recipientId: recipient.id,
          message: body.message,
        },
        include: {
          sender: { select: { id: true, name: true, avatarColor: true } },
          recipient: { select: { id: true, name: true, avatarColor: true } },
          task: { select: { id: true, title: true, dueDate: true } },
        },
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'REMINDER',
        entityId: created.id,
        action: 'REMINDER_SENT',
        summary: `${req.user!.name} gửi nhắc nhở tới ${recipient.name} về "${task.title}"`,
        metadata: { taskId: task.id, recipientId: recipient.id },
      });

      return created;
    });

    res.status(201).json(reminder);
  })
);

calendarRouter.patch(
  '/reminders/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.reminder.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'REMINDER_NOT_FOUND', 'Không tìm thấy nhắc nhở');
    }
    if (existing.recipientId !== req.user!.id && req.user!.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền đánh dấu nhắc nhở này');
    }

    const updated = await prisma.reminder.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });

    res.json(updated);
  })
);
