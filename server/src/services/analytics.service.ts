import { prisma } from '../lib/prisma.js';

export interface AnalyticsFilter {
  milestoneId?: string;
  days?: number;
}

export function computeSuggestedScore(
  assignedTasks: number,
  completedTasks: number,
  onTimeCompleted: number
): number | null {
  if (assignedTasks === 0) return null;
  const completionRate = completedTasks / assignedTasks;
  const onTimeRate = completedTasks === 0 ? 0 : onTimeCompleted / completedTasks;
  const raw = (completionRate * 0.6 + onTimeRate * 0.4) * 10;
  return Math.round(raw * 10) / 10;
}

export function computeIslandStage(completionPercent: number): {
  stage: number;
  label: string;
} {
  if (completionPercent <= 0) {
    return { stage: 0, label: 'Đất trống & Cọc bản vẽ' };
  }
  if (completionPercent < 25) {
    return { stage: 1, label: 'Đổ nền móng & Tập kết vật liệu' };
  }
  if (completionPercent < 50) {
    return { stage: 2, label: 'Dựng khung & Xây tường' };
  }
  if (completionPercent < 75) {
    return { stage: 3, label: 'Lợp mái & Lắp cửa' };
  }
  if (completionPercent < 100) {
    return { stage: 4, label: 'Sơn hoàn thiện & Vườn cây' };
  }
  return { stage: 5, label: 'Ngôi nhà hoàn thiện rực rỡ' };
}

export async function getContributionMetrics(
  projectId: string,
  filter: AnalyticsFilter = {}
) {
  const now = new Date();
  const since =
    filter.days && filter.days > 0
      ? new Date(now.getTime() - filter.days * 24 * 60 * 60 * 1000)
      : undefined;

  const [users, tasks, activityLogs, toolUsages, activeRulesCount, ackCount] =
    await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          jobTitle: true,
          avatarColor: true,
        },
        orderBy: [{ role: 'asc' }, { name: 'asc' }],
      }),
      prisma.task.findMany({
        where: {
          projectId,
          ...(filter.milestoneId ? { milestoneId: filter.milestoneId } : {}),
          ...(since ? { updatedAt: { gte: since } } : {}),
        },
      }),
      prisma.activityLog.findMany({
        where: {
          projectId,
          ...(since ? { createdAt: { gte: since } } : {}),
        },
        select: { actorId: true },
      }),
      prisma.taskToolUsage.findMany({
        where: {
          task: {
            projectId,
            ...(filter.milestoneId ? { milestoneId: filter.milestoneId } : {}),
          },
          ...(since ? { createdAt: { gte: since } } : {}),
        },
        select: { userId: true },
      }),
      prisma.projectRule.count({ where: { projectId, isActive: true } }),
      prisma.ruleAcknowledgement.count({
        where: { rule: { projectId, isActive: true } },
      }),
    ]);

  const members = users.map((u) => {
    const myTasks = tasks.filter((t) => t.assigneeId === u.id);
    const assignedTasks = myTasks.length;
    const completed = myTasks.filter((t) => t.status === 'DONE');
    const completedTasks = completed.length;
    const onTimeCompleted = completed.filter(
      (t) => !t.dueDate || (t.completedAt && t.completedAt <= t.dueDate)
    ).length;
    const lateCompleted = completedTasks - onTimeCompleted;
    const overdueOpen = myTasks.filter(
      (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < now
    ).length;
    const inProgress = myTasks.filter(
      (t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW'
    ).length;

    const completionRate =
      assignedTasks === 0
        ? 0
        : Math.round((completedTasks / assignedTasks) * 100);
    const activityCount = activityLogs.filter((l) => l.actorId === u.id).length;
    const toolUsageCount = toolUsages.filter((tu) => tu.userId === u.id).length;

    return {
      user: u,
      assignedTasks,
      completedTasks,
      completionRate,
      onTimeCompleted,
      lateCompleted,
      overdueOpen,
      inProgress,
      activityCount,
      toolUsageCount,
      suggestedScore: computeSuggestedScore(
        assignedTasks,
        completedTasks,
        onTimeCompleted
      ),
    };
  });

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'DONE').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < now
  ).length;
  const totalPossibleAcks = activeRulesCount * users.length;
  const ruleAckRate =
    totalPossibleAcks === 0
      ? 100
      : Math.round((ackCount / totalPossibleAcks) * 100);

  return {
    summary: {
      totalTasks,
      doneTasks,
      completionRate:
        totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100),
      overdueTasks,
      ruleAckRate,
    },
    members,
  };
}

export async function getToolAnalytics(
  projectId: string,
  filter: AnalyticsFilter = {}
) {
  const since =
    filter.days && filter.days > 0
      ? new Date(Date.now() - filter.days * 24 * 60 * 60 * 1000)
      : undefined;

  const usages = await prisma.taskToolUsage.findMany({
    where: {
      task: {
        projectId,
        ...(filter.milestoneId ? { milestoneId: filter.milestoneId } : {}),
      },
      ...(since ? { createdAt: { gte: since } } : {}),
    },
    include: {
      user: { select: { id: true, name: true, avatarColor: true } },
      task: { select: { id: true, title: true, status: true, milestoneId: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const toolCounts = new Map<string, { toolName: string; category: string; count: number }>();
  const categoryCounts = new Map<string, number>();

  for (const u of usages) {
    const existing = toolCounts.get(u.toolName);
    if (existing) {
      existing.count += 1;
    } else {
      toolCounts.set(u.toolName, { toolName: u.toolName, category: u.category, count: 1 });
    }
    categoryCounts.set(u.category, (categoryCounts.get(u.category) ?? 0) + 1);
  }

  return {
    totalUsages: usages.length,
    topTools: [...toolCounts.values()].sort((a, b) => b.count - a.count),
    byCategory: [...categoryCounts.entries()].map(([category, count]) => ({
      category,
      count,
    })),
    usages,
  };
}

export async function getIslandSnapshot(projectId: string) {
  const now = new Date();
  const [project, milestones, tasks, users] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: projectId } }),
    prisma.milestone.findMany({
      where: { projectId },
      orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        milestoneId: true,
        assigneeId: true,
        dueDate: true,
      },
    }),
    prisma.user.findMany({
      select: { id: true, name: true, role: true, jobTitle: true, avatarColor: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'DONE').length;
  const overdueCount = tasks.filter(
    (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < now
  ).length;
  const completionRate =
    totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);
  const { stage, label: stageLabel } = computeIslandStage(completionRate);

  const milestoneStops = milestones.map((m) => {
    const mTasks = tasks.filter((t) => t.milestoneId === m.id);
    const mDone = mTasks.filter((t) => t.status === 'DONE').length;
    return {
      id: m.id,
      title: m.title,
      status: m.status,
      dueDate: m.dueDate,
      totalTasks: mTasks.length,
      doneTasks: mDone,
      progressPercent:
        mTasks.length === 0 ? 0 : Math.round((mDone / mTasks.length) * 100),
      tasks: mTasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        dueDate: t.dueDate,
        isOverdue: Boolean(t.status !== 'DONE' && t.dueDate && t.dueDate < now),
      })),
    };
  });

  const builders = users
    .map((u) => {
      const doneByUser = tasks.filter(
        (t) => t.assigneeId === u.id && t.status === 'DONE'
      ).length;
      const assignedByUser = tasks.filter((t) => t.assigneeId === u.id).length;
      return {
        ...u,
        doneTasks: doneByUser,
        assignedTasks: assignedByUser,
      };
    })
    .sort((a, b) => b.doneTasks - a.doneTasks);

  return {
    projectId: project.id,
    projectName: project.name,
    projectType: project.projectType,
    totalTasks,
    doneTasks,
    completionRate,
    stage,
    stageLabel,
    weather: overdueCount > 0 ? ('CLOUDY' as const) : ('SUNNY' as const),
    overdueCount,
    milestones: milestoneStops,
    builders,
  };
}
