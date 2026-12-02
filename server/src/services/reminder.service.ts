import { prisma } from '../lib/prisma.js';
import type { AuthUser } from '../middleware/auth.js';

export type DeadlineBucket = 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'ON_TRACK' | 'DONE';

export function classifyDeadline(
  dueDate: Date,
  isDone: boolean,
  leadDays: number,
  now = new Date()
): DeadlineBucket {
  if (isDone) return 'DONE';
  if (dueDate.getTime() < now.getTime()) return 'OVERDUE';

  const startOfTomorrow = new Date(now);
  startOfTomorrow.setHours(23, 59, 59, 999);
  if (dueDate.getTime() <= startOfTomorrow.getTime()) return 'TODAY';

  const leadLimit = new Date(now.getTime() + leadDays * 24 * 60 * 60 * 1000);
  if (dueDate.getTime() <= leadLimit.getTime()) return 'UPCOMING';

  return 'ON_TRACK';
}

export async function getCalendarData(
  projectId: string,
  leadDays: number,
  user: AuthUser,
  options: { scope?: 'mine' | 'team'; milestoneId?: string; month?: string }
) {
  const scope = options.scope ?? 'team';
  const now = new Date();

  const [tasks, milestones] = await Promise.all([
    prisma.task.findMany({
      where: {
        projectId,
        dueDate: { not: null },
        ...(scope === 'mine' ? { assigneeId: user.id } : {}),
        ...(options.milestoneId ? { milestoneId: options.milestoneId } : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, avatarColor: true } },
        milestone: { select: { id: true, title: true } },
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.milestone.findMany({
      where: {
        projectId,
        dueDate: { not: null },
        ...(options.milestoneId ? { id: options.milestoneId } : {}),
      },
      orderBy: { dueDate: 'asc' },
    }),
  ]);

  const taskEvents = tasks.map((t) => ({
    id: t.id,
    kind: 'TASK' as const,
    title: t.title,
    dueDate: t.dueDate!,
    status: t.status,
    priority: t.priority,
    bucket: classifyDeadline(t.dueDate!, t.status === 'DONE', leadDays, now),
    assignee: t.assignee,
    milestone: t.milestone,
  }));

  const milestoneEvents = milestones.map((m) => ({
    id: m.id,
    kind: 'MILESTONE' as const,
    title: m.title,
    dueDate: m.dueDate!,
    status: m.status,
    priority: 'HIGH' as const,
    bucket: classifyDeadline(m.dueDate!, m.status === 'COMPLETED', leadDays, now),
    assignee: null,
    milestone: { id: m.id, title: m.title },
  }));

  const allEvents = [...milestoneEvents, ...taskEvents].sort(
    (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
  );

  // Filter month grid events if month=YYYY-MM supplied
  let gridEvents = allEvents;
  if (options.month && /^\d{4}-\d{2}$/.test(options.month)) {
    const [y, m] = options.month.split('-').map(Number);
    const monthStart = new Date(y, m - 1, 1);
    const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
    gridEvents = allEvents.filter(
      (e) => e.dueDate >= monthStart && e.dueDate <= monthEnd
    );
  }

  const endOfWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const openEvents = allEvents.filter((e) => e.bucket !== 'DONE');

  return {
    leadDays,
    events: gridEvents,
    agenda: {
      overdue: openEvents.filter((e) => e.bucket === 'OVERDUE'),
      today: openEvents.filter((e) => e.bucket === 'TODAY'),
      upcoming: openEvents.filter((e) => e.bucket === 'UPCOMING'),
      thisWeek: openEvents.filter(
        (e) => e.bucket === 'ON_TRACK' && e.dueDate <= endOfWeek
      ),
    },
  };
}

export async function getRemindersForUser(
  projectId: string,
  leadDays: number,
  user: AuthUser
) {
  const now = new Date();
  const leadLimit = new Date(now.getTime() + leadDays * 24 * 60 * 60 * 1000);

  const [openTasks, openMilestones, manualReminders] = await Promise.all([
    prisma.task.findMany({
      where: {
        projectId,
        status: { not: 'DONE' },
        dueDate: { not: null, lte: leadLimit },
      },
      include: {
        assignee: { select: { id: true, name: true, avatarColor: true } },
        milestone: { select: { id: true, title: true } },
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.milestone.findMany({
      where: {
        projectId,
        status: { not: 'COMPLETED' },
        dueDate: { not: null, lte: leadLimit },
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.reminder.findMany({
      where: {
        projectId,
        recipientId: user.id,
      },
      include: {
        sender: { select: { id: true, name: true, avatarColor: true } },
        task: { select: { id: true, title: true, status: true, dueDate: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const personalTasks = openTasks
    .filter((t) => t.assigneeId === user.id)
    .map((t) => ({
      id: t.id,
      kind: 'TASK' as const,
      title: t.title,
      dueDate: t.dueDate!,
      bucket: classifyDeadline(t.dueDate!, false, leadDays, now),
      assignee: t.assignee,
    }));

  const milestoneAlerts = openMilestones.map((m) => ({
    id: m.id,
    kind: 'MILESTONE' as const,
    title: m.title,
    dueDate: m.dueDate!,
    bucket: classifyDeadline(m.dueDate!, false, leadDays, now),
    assignee: null,
  }));

  const personal = [...personalTasks, ...milestoneAlerts].sort(
    (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
  );

  const teamSummary =
    user.role === 'LEADER'
      ? {
          overdueTasks: openTasks
            .filter((t) => t.dueDate! < now)
            .map((t) => ({
              id: t.id,
              title: t.title,
              dueDate: t.dueDate!,
              assignee: t.assignee,
            })),
          unassignedUpcomingTasks: openTasks
            .filter((t) => t.assigneeId === null)
            .map((t) => ({
              id: t.id,
              title: t.title,
              dueDate: t.dueDate!,
            })),
        }
      : undefined;

  const unreadManualCount = manualReminders.filter((r) => !r.isRead).length;
  const urgentAutoCount = personal.filter(
    (a) => a.bucket === 'OVERDUE' || a.bucket === 'TODAY'
  ).length;

  return {
    leadDays,
    autoAlerts: {
      personal,
      ...(teamSummary ? { teamSummary } : {}),
    },
    manualReminders,
    unreadManualCount,
    unreadCount: unreadManualCount + urgentAutoCount,
  };
}
