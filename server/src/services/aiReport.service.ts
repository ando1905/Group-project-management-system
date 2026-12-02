import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getContributionMetrics,
  getIslandSnapshot,
  getToolAnalytics,
} from './analytics.service.js';
import { getAnonymizedReviewSummary } from './review.service.js';

export interface GenerateReportOptions {
  scopeType: 'DATE_RANGE' | 'MILESTONE';
  days?: number;
  milestoneId?: string | null;
  includeReviews?: boolean;
}

export const aiReportContentSchema = z.object({
  overview: z.object({
    summary: z.string().min(1),
    completionRate: z.number(),
    islandStage: z.number().int().min(0).max(5),
  }),
  recentUpdates: z.array(z.string()),
  overdueAndUpcoming: z.object({
    overdue: z.array(
      z.object({
        title: z.string(),
        assignee: z.string(),
        dueDate: z.string().nullable().optional(),
        daysOverdue: z.number().int().min(0),
      })
    ),
    upcoming: z.array(
      z.object({
        title: z.string(),
        assignee: z.string(),
        dueDate: z.string().nullable().optional(),
        daysRemaining: z.number().int().min(0),
      })
    ),
  }),
  toolTransparency: z.array(
    z.object({
      memberName: z.string(),
      toolName: z.string(),
      category: z.string(),
      taskTitle: z.string(),
      purpose: z.string(),
    })
  ),
  rulesAndNextSteps: z.object({
    ruleNotes: z.array(z.string()),
    reviewSummary: z.string().nullable().optional(),
    nextActions: z.array(z.string()),
  }),
});

export type AiReportContent = z.infer<typeof aiReportContentSchema>;

export interface ProjectReportSnapshot {
  project: {
    id: string;
    name: string;
    projectType: string;
    aiContextNote: string;
    reminderLeadDays: number;
  };
  scopeLabel: string;
  dateFrom: Date | null;
  dateTo: Date | null;
  milestoneId: string | null;
  completionRate: number;
  totalTasks: number;
  doneTasks: number;
  islandStage: number;
  islandStageLabel: string;
  recentActivities: Array<{ summary: string; action: string; createdAt: string }>;
  overdueTasks: Array<{ title: string; assignee: string; dueDate: string; daysOverdue: number }>;
  upcomingTasks: Array<{ title: string; assignee: string; dueDate: string; daysRemaining: number }>;
  unassignedOpenCount: number;
  members: Array<{
    name: string;
    assignedTasks: number;
    completedTasks: number;
    completionRate: number;
    onTimeCompleted: number;
    lateCompleted: number;
    overdueOpen: number;
  }>;
  toolUsages: Array<{
    memberName: string;
    toolName: string;
    category: string;
    taskTitle: string;
    purpose: string;
  }>;
  activeRules: Array<{
    title: string;
    category: string;
    severity: string;
    ackCount: number;
    totalMembers: number;
  }>;
  doneTasksMissingToolLog: string[];
  anonymizedReviews: Awaited<ReturnType<typeof getAnonymizedReviewSummary>>;
}

export type AiCallerFn = (snapshot: ProjectReportSnapshot) => Promise<AiReportContent>;

export async function collectProjectSnapshot(
  projectId: string,
  options: GenerateReportOptions
): Promise<ProjectReportSnapshot> {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Không tìm thấy dự án');
  }

  const now = new Date();
  const days = options.scopeType === 'DATE_RANGE' ? options.days ?? 7 : undefined;
  const dateFrom = days ? new Date(now.getTime() - days * 24 * 60 * 60 * 1000) : null;
  const dateTo = days ? now : null;
  const milestoneId = options.scopeType === 'MILESTONE' ? options.milestoneId ?? null : null;

  if (options.scopeType === 'MILESTONE' && !milestoneId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng chọn Milestone để tạo báo cáo');
  }

  const milestone = milestoneId
    ? await prisma.milestone.findUnique({ where: { id: milestoneId } })
    : null;
  if (milestoneId && !milestone) {
    throw new AppError(404, 'MILESTONE_NOT_FOUND', 'Không tìm thấy Milestone');
  }

  const leadLimit = new Date(
    now.getTime() + project.reminderLeadDays * 24 * 60 * 60 * 1000
  );

  const [
    contributions,
    toolAnalytics,
    island,
    tasks,
    activities,
    rules,
    totalMembers,
    anonymizedReviews,
  ] = await Promise.all([
    getContributionMetrics(projectId, { milestoneId: milestoneId ?? undefined, days }),
    getToolAnalytics(projectId, { milestoneId: milestoneId ?? undefined, days }),
    getIslandSnapshot(projectId),
    prisma.task.findMany({
      where: {
        projectId,
        ...(milestoneId ? { milestoneId } : {}),
      },
      include: {
        assignee: { select: { name: true } },
        _count: { select: { toolUsages: true } },
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.activityLog.findMany({
      where: {
        projectId,
        ...(dateFrom ? { createdAt: { gte: dateFrom } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.projectRule.findMany({
      where: { projectId, isActive: true },
      include: { _count: { select: { acknowledgements: true } } },
      orderBy: [{ isPinned: 'desc' }, { severity: 'asc' }],
    }),
    prisma.projectMember.count({ where: { projectId } }),
    options.includeReviews
      ? getAnonymizedReviewSummary(projectId, milestoneId ?? undefined)
      : Promise.resolve(null),
  ]);

  const overdueTasks = tasks
    .filter((t) => t.status !== 'DONE' && t.dueDate && t.dueDate < now)
    .map((t) => ({
      title: t.title,
      assignee: t.assignee?.name ?? 'Chưa phân công',
      dueDate: t.dueDate!.toISOString(),
      daysOverdue: Math.max(
        1,
        Math.ceil((now.getTime() - t.dueDate!.getTime()) / (24 * 60 * 60 * 1000))
      ),
    }));

  const upcomingTasks = tasks
    .filter(
      (t) =>
        t.status !== 'DONE' && t.dueDate && t.dueDate >= now && t.dueDate <= leadLimit
    )
    .map((t) => ({
      title: t.title,
      assignee: t.assignee?.name ?? 'Chưa phân công',
      dueDate: t.dueDate!.toISOString(),
      daysRemaining: Math.max(
        0,
        Math.ceil((t.dueDate!.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
      ),
    }));

  const doneTasksMissingToolLog = tasks
    .filter((t) => t.status === 'DONE' && t._count.toolUsages === 0)
    .map((t) => t.title);

  const scopeLabel = milestone
    ? `Milestone: ${milestone.title}`
    : `${days ?? 7} ngày gần nhất`;

  return {
    project: {
      id: project.id,
      name: project.name,
      projectType: project.projectType,
      aiContextNote: project.aiContextNote,
      reminderLeadDays: project.reminderLeadDays,
    },
    scopeLabel,
    dateFrom,
    dateTo,
    milestoneId,
    completionRate: contributions.summary.completionRate,
    totalTasks: contributions.summary.totalTasks,
    doneTasks: contributions.summary.doneTasks,
    islandStage: island.stage,
    islandStageLabel: island.stageLabel,
    recentActivities: activities.map((a) => ({
      summary: a.summary,
      action: a.action,
      createdAt: a.createdAt.toISOString(),
    })),
    overdueTasks,
    upcomingTasks,
    unassignedOpenCount: tasks.filter((t) => t.status !== 'DONE' && !t.assigneeId).length,
    members: contributions.members.map((m) => ({
      name: m.user.name,
      assignedTasks: m.assignedTasks,
      completedTasks: m.completedTasks,
      completionRate: m.completionRate,
      onTimeCompleted: m.onTimeCompleted,
      lateCompleted: m.lateCompleted,
      overdueOpen: m.overdueOpen,
    })),
    toolUsages: toolAnalytics.usages.slice(0, 20).map((u) => ({
      memberName: u.user.name,
      toolName: u.toolName,
      category: u.category,
      taskTitle: u.task.title,
      purpose: u.purpose,
    })),
    activeRules: rules.map((r) => ({
      title: r.title,
      category: r.category,
      severity: r.severity,
      ackCount: r._count.acknowledgements,
      totalMembers,
    })),
    doneTasksMissingToolLog,
    anonymizedReviews,
  };
}

export function buildFallbackReport(snapshot: ProjectReportSnapshot): AiReportContent {
  const recentUpdates =
    snapshot.recentActivities.length > 0
      ? snapshot.recentActivities.slice(0, 8).map((a) => a.summary)
      : ['Chưa có cập nhật mới trong phạm vi thời gian đã chọn.'];

  const ruleNotes: string[] = [];
  for (const r of snapshot.activeRules) {
    if (r.ackCount < r.totalMembers) {
      ruleNotes.push(
        `Nội quy "${r.title}" mới có ${r.ackCount}/${r.totalMembers} thành viên xác nhận đồng ý.`
      );
    }
  }
  const hasToolRule = snapshot.activeRules.some((r) => r.category === 'AI_TOOL');
  if (hasToolRule && snapshot.doneTasksMissingToolLog.length > 0) {
    ruleNotes.push(
      `Có ${snapshot.doneTasksMissingToolLog.length} công việc đã hoàn thành nhưng chưa khai báo Nhật ký công cụ: ${snapshot.doneTasksMissingToolLog.join(', ')}.`
    );
  }
  if (snapshot.overdueTasks.length > 0) {
    ruleNotes.push(
      `Hiện có ${snapshot.overdueTasks.length} công việc quá hạn cần đối chiếu với nội quy báo trễ hạn.`
    );
  }
  if (ruleNotes.length === 0) {
    ruleNotes.push('Nhóm đang tuân thủ tốt các nội quy hiện hành.');
  }

  let reviewSummary: string | null = null;
  if (snapshot.anonymizedReviews) {
    const rev = snapshot.anonymizedReviews;
    const parts: string[] = [];
    if (rev.avgSelfScore !== null) parts.push(`Điểm tự đánh giá TB: ${rev.avgSelfScore}/10`);
    if (rev.avgLeaderMemberScore !== null)
      parts.push(`Điểm Nhóm trưởng chấm TB: ${rev.avgLeaderMemberScore}/10`);
    if (rev.avgLeaderFeedbackScore !== null)
      parts.push(
        `Điểm góp ý điều phối Nhóm trưởng TB: ${rev.avgLeaderFeedbackScore}/10 (${rev.leaderFeedbackCount} lượt)`
      );
    reviewSummary = parts.join(' • ') || null;
  }

  const nextActions: string[] = [];
  if (snapshot.overdueTasks.length > 0) {
    nextActions.push(
      `Ưu tiên xử lý dứt điểm ${snapshot.overdueTasks.length} công việc quá hạn (đặc biệt: ${snapshot.overdueTasks
        .slice(0, 2)
        .map((t) => `"${t.title}" - ${t.assignee}`)
        .join(', ')}).`
    );
  }
  if (snapshot.upcomingTasks.length > 0) {
    nextActions.push(
      `Theo sát ${snapshot.upcomingTasks.length} công việc sắp đến hạn trong ${snapshot.project.reminderLeadDays} ngày tới.`
    );
  }
  if (snapshot.doneTasksMissingToolLog.length > 0) {
    nextActions.push('Bổ sung Nhật ký công cụ cho các task đã hoàn thành để đảm bảo minh bạch.');
  }
  if (snapshot.unassignedOpenCount > 0) {
    nextActions.push(
      `Phân công người phụ trách cho ${snapshot.unassignedOpenCount} công việc đang bỏ trống.`
    );
  }
  if (nextActions.length === 0) {
    nextActions.push('Duy trì nhịp tiến độ hiện tại và chuẩn bị tổng duyệt Milestone kế tiếp.');
  }

  return {
    overview: {
      summary: `Dự án "${snapshot.project.name}" (${snapshot.scopeLabel}) đạt ${snapshot.doneTasks}/${snapshot.totalTasks} công việc hoàn thành (${snapshot.completionRate}%), Đảo Tiến Độ đang ở Giai đoạn ${snapshot.islandStage} (${snapshot.islandStageLabel}). Hiện có ${snapshot.overdueTasks.length} công việc quá hạn và ${snapshot.upcomingTasks.length} công việc sắp đến hạn.`,
      completionRate: snapshot.completionRate,
      islandStage: snapshot.islandStage,
    },
    recentUpdates,
    overdueAndUpcoming: {
      overdue: snapshot.overdueTasks,
      upcoming: snapshot.upcomingTasks,
    },
    toolTransparency: snapshot.toolUsages,
    rulesAndNextSteps: {
      ruleNotes,
      reviewSummary,
      nextActions,
    },
  };
}

export function renderReportMarkdown(
  projectName: string,
  scopeLabel: string,
  source: 'AI' | 'FALLBACK',
  content: AiReportContent
): string {
  const lines: string[] = [
    `# Báo cáo Tiến độ Dự án — ${projectName}`,
    '',
    `> **Phạm vi:** ${scopeLabel} • **Nguồn tổng hợp:** ${
      source === 'AI' ? 'AI (Gemini)' : 'Fallback Mode (Rule-based)'
    }`,
    '',
    '## 1. Tổng quan tiến độ',
    content.overview.summary,
    '',
    '## 2. Các cập nhật nổi bật gần đây',
    ...content.recentUpdates.map((u) => `- ${u}`),
    '',
    '## 3. Công việc quá hạn & sắp đến hạn',
    '### Quá hạn',
    ...(content.overdueAndUpcoming.overdue.length > 0
      ? content.overdueAndUpcoming.overdue.map(
          (t) => `- **${t.title}** — Phụ trách: ${t.assignee} *(trễ ${t.daysOverdue} ngày)*`
        )
      : ['- Không có công việc quá hạn.']),
    '',
    '### Sắp đến hạn',
    ...(content.overdueAndUpcoming.upcoming.length > 0
      ? content.overdueAndUpcoming.upcoming.map(
          (t) => `- **${t.title}** — Phụ trách: ${t.assignee} *(còn ${t.daysRemaining} ngày)*`
        )
      : ['- Không có công việc sắp đến hạn.']),
    '',
    '## 4. Minh bạch công cụ & Cách thực hiện',
    ...(content.toolTransparency.length > 0
      ? content.toolTransparency.map(
          (t) =>
            `- **${t.memberName}** dùng **${t.toolName}** (${t.category}) cho *${t.taskTitle}*: ${t.purpose}`
        )
      : ['- Chưa có bản ghi khai báo công cụ trong phạm vi này.']),
    '',
    '## 5. Tuân thủ nội quy, nhận xét & Gợi ý hành động tiếp theo',
    ...content.rulesAndNextSteps.ruleNotes.map((n) => `- ${n}`),
  ];

  if (content.rulesAndNextSteps.reviewSummary) {
    lines.push('');
    lines.push(`**Tóm tắt đánh giá nội bộ:** ${content.rulesAndNextSteps.reviewSummary}`);
  }

  lines.push('');
  lines.push('### Hành động ưu tiên tiếp theo');
  content.rulesAndNextSteps.nextActions.forEach((a, idx) => {
    lines.push(`${idx + 1}. ${a}`);
  });

  return lines.join('\n');
}

async function callGeminiWithTimeout(
  snapshot: ProjectReportSnapshot,
  timeoutMs = 15000
): Promise<AiReportContent> {
  const ai = new GoogleGenAI({ apiKey: env.AI_API_KEY });

  const prompt = [
    'Bạn là trợ lý quản lý dự án cho nhóm sinh viên. Hãy tạo Báo cáo tiến độ bằng tiếng Việt dựa HOÀN TOÀN trên dữ liệu JSON thực tế dưới đây.',
    'TUYỆT ĐỐI KHÔNG bịa đặt số liệu, không tự thêm tên người hay công việc không có trong JSON. Không suy đoán danh tính người gửi đánh giá ẩn danh.',
    `Ngữ cảnh loại dự án (${snapshot.project.projectType}): ${snapshot.project.aiContextNote}`,
    'Trả về đúng JSON hợp lệ khớp cấu trúc:',
    '{ "overview": { "summary": string, "completionRate": number, "islandStage": number }, "recentUpdates": string[], "overdueAndUpcoming": { "overdue": [{ "title": string, "assignee": string, "dueDate": string, "daysOverdue": number }], "upcoming": [{ "title": string, "assignee": string, "dueDate": string, "daysRemaining": number }] }, "toolTransparency": [{ "memberName": string, "toolName": string, "category": string, "taskTitle": string, "purpose": string }], "rulesAndNextSteps": { "ruleNotes": string[], "reviewSummary": string | null, "nextActions": string[] } }',
    '',
    'DỮ LIỆU THỰC TẾ TỪ DATABASE:',
    JSON.stringify(snapshot),
  ].join('\n');

  const responsePromise = ai.models.generateContent({
    model: env.AI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  });

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
  });

  const response = await Promise.race([responsePromise, timeoutPromise]);
  const text = response.text?.trim();
  if (!text) {
    throw new Error('EMPTY_AI_RESPONSE');
  }

  const parsed = JSON.parse(text);
  return aiReportContentSchema.parse(parsed);
}

export async function generateProjectAiReport(
  projectId: string,
  actorId: string,
  options: GenerateReportOptions,
  customAiCaller?: AiCallerFn
) {
  const snapshot = await collectProjectSnapshot(projectId, options);

  let source: 'AI' | 'FALLBACK' = 'FALLBACK';
  let contentJson: AiReportContent;

  const canCallAi = Boolean(customAiCaller || env.AI_API_KEY.trim());
  if (canCallAi) {
    try {
      const caller = customAiCaller ?? ((snap) => callGeminiWithTimeout(snap));
      contentJson = aiReportContentSchema.parse(await caller(snapshot));
      source = 'AI';
    } catch (err) {
      console.warn(
        '[ai-report] AI call failed, switching to rule-based fallback:',
        err instanceof Error ? err.message : 'unknown error'
      );
      contentJson = buildFallbackReport(snapshot);
      source = 'FALLBACK';
    }
  } else {
    contentJson = buildFallbackReport(snapshot);
    source = 'FALLBACK';
  }

  const contentMarkdown = renderReportMarkdown(
    snapshot.project.name,
    snapshot.scopeLabel,
    source,
    contentJson
  );

  const saved = await prisma.progressReport.create({
    data: {
      projectId: snapshot.project.id,
      createdById: actorId,
      scopeType: options.scopeType,
      milestoneId: snapshot.milestoneId,
      dateFrom: snapshot.dateFrom,
      dateTo: snapshot.dateTo,
      includeReviews: Boolean(options.includeReviews),
      source,
      contentJson,
      contentMarkdown,
    },
    include: {
      createdBy: { select: { id: true, name: true, avatarColor: true } },
      milestone: { select: { id: true, title: true } },
    },
  });

  return saved;
}
