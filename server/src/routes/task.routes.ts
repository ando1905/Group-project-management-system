import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';

export const taskRouter = Router();

const taskStatusEnum = z.enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
const taskPriorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);

const createTaskSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(5000).optional().default(''),
  milestoneId: z.string().uuid().nullable().optional(),
  status: taskStatusEnum.optional().default('BACKLOG'),
  priority: taskPriorityEnum.optional().default('MEDIUM'),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  position: z.number().int().min(0).optional().default(0),
});

const updateTaskSchema = createTaskSchema.partial();

const updateStatusSchema = z.object({
  status: taskStatusEnum,
  position: z.number().int().min(0).optional(),
});

const createCommentSchema = z.object({
  content: z.string().min(1).max(3000),
});

const createToolUsageSchema = z.object({
  toolName: z.string().min(1).max(120),
  category: z.enum(['AI', 'DEV', 'DESIGN', 'RESEARCH', 'OTHER']).default('OTHER'),
  purpose: z.string().min(1).max(1500),
  resultNote: z.string().max(1500).nullable().optional(),
});

const createSubtaskSchema = z.object({
  title: z.string().trim().min(1, 'Vui lòng nhập nội dung việc con').max(255),
});

const updateSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  isDone: z.boolean().optional(),
});

async function assertTaskRelationsInProject(
  projectId: string,
  milestoneId?: string | null,
  assigneeId?: string | null
) {
  if (milestoneId) {
    const ms = await prisma.milestone.findFirst({
      where: { id: milestoneId, projectId },
      select: { id: true },
    });
    if (!ms) {
      throw new AppError(400, 'INVALID_MILESTONE', 'Milestone không thuộc dự án này');
    }
  }
  if (assigneeId) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: assigneeId } },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(400, 'INVALID_ASSIGNEE', 'Người phụ trách không thuộc dự án này');
    }
  }
}

const userChipSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  jobTitle: true,
  avatarColor: true,
};

const taskDetailInclude = {
  assignee: { select: userChipSelect },
  createdBy: { select: userChipSelect },
  milestone: { select: { id: true, title: true, status: true, dueDate: true } },
  comments: {
    include: { author: { select: userChipSelect } },
    orderBy: { createdAt: 'asc' as const },
  },
  toolUsages: {
    include: { user: { select: userChipSelect } },
    orderBy: { createdAt: 'desc' as const },
  },
  subtasks: {
    orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }],
  },
};

function canMemberModifyTask(
  user: AuthUser,
  task: { assigneeId: string | null; createdById: string },
  incomingAssigneeId?: string | null
): boolean {
  if (user.role === 'LEADER') return true;
  const isOwner = task.assigneeId === user.id || task.createdById === user.id;
  if (isOwner) {
    // Members cannot reassign a task to someone else
    if (
      incomingAssigneeId !== undefined &&
      incomingAssigneeId !== null &&
      incomingAssigneeId !== user.id
    ) {
      return false;
    }
    return true;
  }
  // Members can self-assign an unassigned task
  if (task.assigneeId === null && incomingAssigneeId === user.id) {
    return true;
  }
  return false;
}

taskRouter.get(
  '/tasks',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const where: Prisma.TaskWhereInput = { projectId: project.id };

    if (typeof req.query.milestoneId === 'string' && req.query.milestoneId) {
      where.milestoneId = req.query.milestoneId;
    }
    if (typeof req.query.status === 'string' && req.query.status) {
      where.status = req.query.status as Prisma.EnumTaskStatusFilter['equals'];
    }
    if (typeof req.query.assigneeId === 'string' && req.query.assigneeId) {
      where.assigneeId =
        req.query.assigneeId === 'unassigned' ? null : req.query.assigneeId;
    }
    if (typeof req.query.priority === 'string' && req.query.priority) {
      where.priority = req.query.priority as Prisma.EnumTaskPriorityFilter['equals'];
    }
    if (req.query.overdue === 'true') {
      where.status = { not: 'DONE' };
      where.dueDate = { lt: new Date() };
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      where.OR = [
        { title: { contains: req.query.search.trim(), mode: 'insensitive' } },
        { description: { contains: req.query.search.trim(), mode: 'insensitive' } },
      ];
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignee: { select: userChipSelect },
        milestone: { select: { id: true, title: true, status: true } },
        subtasks: { select: { id: true, isDone: true } },
        _count: { select: { comments: true, toolUsages: true } },
      },
      orderBy: [{ status: 'asc' }, { position: 'asc' }, { createdAt: 'desc' }],
    });

    res.json(tasks);
  })
);

taskRouter.post(
  '/tasks',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createTaskSchema.parse(req.body);
    const project = await getDefaultProject(req);

    // Members can only assign new tasks to themselves or leave unassigned
    if (
      req.user!.role !== 'LEADER' &&
      body.assigneeId &&
      body.assigneeId !== req.user!.id
    ) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Thành viên chỉ có thể tự nhận task cho bản thân hoặc để trống người phụ trách'
      );
    }

    await assertTaskRelationsInProject(project.id, body.milestoneId, body.assigneeId);

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          projectId: project.id,
          milestoneId: body.milestoneId ?? null,
          title: body.title,
          description: body.description,
          status: body.status,
          priority: body.priority,
          assigneeId: body.assigneeId ?? null,
          createdById: req.user!.id,
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
          completedAt: body.status === 'DONE' ? new Date() : null,
          position: body.position,
        },
        include: taskDetailInclude,
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'TASK',
        entityId: created.id,
        action: 'TASK_CREATED',
        summary: `${req.user!.name} tạo công việc: ${created.title}`,
        metadata: {
          status: created.status,
          assigneeId: created.assigneeId,
          dueDate: created.dueDate,
        },
      });

      return created;
    });

    res.status(201).json(task);
  })
);

taskRouter.get(
  '/tasks/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const task = await prisma.task.findFirst({
      where: { id, projectId: project.id },
      include: taskDetailInclude,
    });
    if (!task) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }
    res.json(task);
  })
);

taskRouter.patch(
  '/tasks/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateTaskSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }

    if (!canMemberModifyTask(req.user!, existing, body.assigneeId)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Bạn chỉ có quyền cập nhật công việc được giao cho mình hoặc do mình tạo'
      );
    }

    await assertTaskRelationsInProject(
      project.id,
      body.milestoneId !== undefined ? body.milestoneId : undefined,
      body.assigneeId !== undefined ? body.assigneeId : undefined
    );

    const nextStatus = body.status ?? existing.status;
    let nextCompletedAt: Date | null | undefined = undefined;
    if (body.status !== undefined && body.status !== existing.status) {
      if (body.status === 'DONE') {
        nextCompletedAt = new Date();
      } else if (existing.status === 'DONE') {
        nextCompletedAt = null;
      }
    }

    const nextDueDate =
      body.dueDate !== undefined
        ? body.dueDate
          ? new Date(body.dueDate)
          : null
        : existing.dueDate;

    const updated = await prisma.$transaction(async (tx) => {
      const task = await tx.task.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.milestoneId !== undefined ? { milestoneId: body.milestoneId } : {}),
          ...(body.priority !== undefined ? { priority: body.priority } : {}),
          ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.position !== undefined ? { position: body.position } : {}),
          ...(body.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
          ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
        },
        include: taskDetailInclude,
      });

      let loggedSpecific = false;

      if (body.status !== undefined && body.status !== existing.status) {
        loggedSpecific = true;
        await logActivity(tx, {
          projectId: existing.projectId,
          actorId: req.user!.id,
          entityType: 'TASK',
          entityId: task.id,
          action: 'TASK_STATUS_CHANGED',
          summary: `${req.user!.name} chuyển "${task.title}" từ ${existing.status} sang ${nextStatus}`,
          metadata: { from: existing.status, to: nextStatus },
        });
      }

      if (body.assigneeId !== undefined && body.assigneeId !== existing.assigneeId) {
        loggedSpecific = true;
        await logActivity(tx, {
          projectId: existing.projectId,
          actorId: req.user!.id,
          entityType: 'TASK',
          entityId: task.id,
          action: 'TASK_ASSIGNED',
          summary: `${req.user!.name} cập nhật người phụ trách cho "${task.title}"`,
          metadata: { fromAssigneeId: existing.assigneeId, toAssigneeId: body.assigneeId },
        });
      }

      const oldDueIso = existing.dueDate?.toISOString() ?? null;
      const newDueIso = nextDueDate?.toISOString() ?? null;
      if (body.dueDate !== undefined && oldDueIso !== newDueIso) {
        loggedSpecific = true;
        await logActivity(tx, {
          projectId: existing.projectId,
          actorId: req.user!.id,
          entityType: 'TASK',
          entityId: task.id,
          action: 'TASK_DUE_DATE_CHANGED',
          summary: `${req.user!.name} thay đổi hạn hoàn thành của "${task.title}"`,
          metadata: { fromDueDate: oldDueIso, toDueDate: newDueIso },
        });
      }

      if (!loggedSpecific) {
        await logActivity(tx, {
          projectId: existing.projectId,
          actorId: req.user!.id,
          entityType: 'TASK',
          entityId: task.id,
          action: 'TASK_UPDATED',
          summary: `${req.user!.name} cập nhật thông tin "${task.title}"`,
          metadata: {},
        });
      }

      return task;
    });

    res.json(updated);
  })
);

taskRouter.patch(
  '/tasks/:id/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateStatusSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }

    if (!canMemberModifyTask(req.user!, existing)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Bạn chỉ có quyền đổi trạng thái công việc của mình'
      );
    }

    let nextCompletedAt: Date | null | undefined = undefined;
    if (body.status !== existing.status) {
      if (body.status === 'DONE') {
        nextCompletedAt = new Date();
      } else if (existing.status === 'DONE') {
        nextCompletedAt = null;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const task = await tx.task.update({
        where: { id },
        data: {
          status: body.status,
          ...(body.position !== undefined ? { position: body.position } : {}),
          ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
        },
        include: taskDetailInclude,
      });

      if (body.status !== existing.status) {
        await logActivity(tx, {
          projectId: existing.projectId,
          actorId: req.user!.id,
          entityType: 'TASK',
          entityId: task.id,
          action: 'TASK_STATUS_CHANGED',
          summary: `${req.user!.name} chuyển "${task.title}" từ ${existing.status} sang ${body.status}`,
          metadata: { from: existing.status, to: body.status },
        });
      }

      return task;
    });

    res.json(updated);
  })
);

taskRouter.delete(
  '/tasks/:id',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id } });
      await logActivity(tx, {
        projectId: existing.projectId,
        actorId: req.user!.id,
        entityType: 'TASK',
        entityId: existing.id,
        action: 'TASK_DELETED',
        summary: `${req.user!.name} xóa công việc: ${existing.title}`,
      });
    });

    res.json({ deleted: true });
  })
);

taskRouter.post(
  '/tasks/:id/comments',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createCommentSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const task = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!task) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          taskId: task.id,
          authorId: req.user!.id,
          content: body.content,
        },
        include: { author: { select: userChipSelect } },
      });

      await logActivity(tx, {
        projectId: task.projectId,
        actorId: req.user!.id,
        entityType: 'TASK',
        entityId: task.id,
        action: 'COMMENT_ADDED',
        summary: `${req.user!.name} bình luận trên "${task.title}"`,
        metadata: { commentId: created.id },
      });

      return created;
    });

    res.status(201).json(comment);
  })
);

taskRouter.post(
  '/tasks/:id/tools',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createToolUsageSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const task = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!task) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }

    const canLog =
      req.user!.role === 'LEADER' ||
      task.assigneeId === req.user!.id ||
      task.createdById === req.user!.id;
    if (!canLog) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Bạn chỉ có thể khai báo công cụ cho công việc được giao cho mình'
      );
    }

    const usage = await prisma.$transaction(async (tx) => {
      const created = await tx.taskToolUsage.create({
        data: {
          taskId: task.id,
          userId: req.user!.id,
          toolName: body.toolName,
          category: body.category,
          purpose: body.purpose,
          resultNote: body.resultNote ?? null,
        },
        include: { user: { select: userChipSelect } },
      });

      await logActivity(tx, {
        projectId: task.projectId,
        actorId: req.user!.id,
        entityType: 'TASK',
        entityId: task.id,
        action: 'TOOL_USAGE_LOGGED',
        summary: `${req.user!.name} khai báo dùng ${created.toolName} (${created.category}) trên "${task.title}"`,
        metadata: { toolName: created.toolName, category: created.category },
      });

      return created;
    });

    res.status(201).json(usage);
  })
);

taskRouter.delete(
  '/tasks/:id/tools/:usageId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const taskId = String(req.params.id);
    const usageId = String(req.params.usageId);
    const project = await getDefaultProject(req);
    const usage = await prisma.taskToolUsage.findFirst({
      where: { id: usageId, taskId, task: { projectId: project.id } },
    });
    if (!usage) {
      throw new AppError(404, 'TOOL_USAGE_NOT_FOUND', 'Không tìm thấy nhật ký công cụ');
    }
    if (req.user!.role !== 'LEADER' && usage.userId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xóa bản ghi này');
    }

    await prisma.taskToolUsage.delete({ where: { id: usageId } });
    res.json({ deleted: true });
  })
);

taskRouter.post(
  '/tasks/:id/subtasks',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createSubtaskSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const task = await prisma.task.findFirst({
      where: { id, projectId: project.id },
    });
    if (!task) {
      throw new AppError(404, 'TASK_NOT_FOUND', 'Không tìm thấy công việc');
    }
    if (!canMemberModifyTask(req.user!, task)) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn chỉ có thể thêm việc con cho công việc của mình');
    }

    const count = await prisma.taskSubtask.count({ where: { taskId: task.id } });
    const created = await prisma.taskSubtask.create({
      data: {
        taskId: task.id,
        title: body.title,
        position: count,
      },
    });
    res.status(201).json(created);
  })
);

taskRouter.patch(
  '/tasks/:id/subtasks/:subtaskId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateSubtaskSchema.parse(req.body);
    const taskId = String(req.params.id);
    const subtaskId = String(req.params.subtaskId);
    const project = await getDefaultProject(req);

    const subtask = await prisma.taskSubtask.findFirst({
      where: { id: subtaskId, taskId, task: { projectId: project.id } },
      include: { task: { select: { assigneeId: true, createdById: true } } },
    });
    if (!subtask) {
      throw new AppError(404, 'SUBTASK_NOT_FOUND', 'Không tìm thấy việc con');
    }
    if (!canMemberModifyTask(req.user!, subtask.task)) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền cập nhật việc con này');
    }

    const updated = await prisma.taskSubtask.update({
      where: { id: subtaskId },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.isDone !== undefined ? { isDone: body.isDone } : {}),
      },
    });
    res.json(updated);
  })
);

taskRouter.delete(
  '/tasks/:id/subtasks/:subtaskId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const taskId = String(req.params.id);
    const subtaskId = String(req.params.subtaskId);
    const project = await getDefaultProject(req);

    const subtask = await prisma.taskSubtask.findFirst({
      where: { id: subtaskId, taskId, task: { projectId: project.id } },
      include: { task: { select: { assigneeId: true, createdById: true } } },
    });
    if (!subtask) {
      throw new AppError(404, 'SUBTASK_NOT_FOUND', 'Không tìm thấy việc con');
    }
    if (!canMemberModifyTask(req.user!, subtask.task)) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xóa việc con này');
    }

    await prisma.taskSubtask.delete({ where: { id: subtaskId } });
    res.json({ deleted: true });
  })
);
