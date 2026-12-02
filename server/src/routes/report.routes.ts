import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { generateProjectAiReport } from '../services/aiReport.service.js';

export const reportRouter = Router();

const generateReportSchema = z.object({
  scopeType: z.enum(['DATE_RANGE', 'MILESTONE']).default('DATE_RANGE'),
  days: z.number().int().min(1).max(90).optional().default(7),
  milestoneId: z.string().uuid().nullable().optional(),
  includeReviews: z.boolean().optional().default(false),
});

async function assertProjectMembership(
  projectId: string,
  userId: string,
  requireLeaderRole = false
) {
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  if (!membership) {
    throw new AppError(403, 'NOT_PROJECT_MEMBER', 'Bạn chưa tham gia dự án này');
  }
  if (requireLeaderRole && membership.role !== 'LEADER') {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng của dự án mới có quyền tạo báo cáo AI');
  }
  return membership;
}

reportRouter.post(
  '/projects/:id/ai-report',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    await assertProjectMembership(projectId, req.user!.id, true);

    const body = generateReportSchema.parse(req.body ?? {});

    const report = await generateProjectAiReport(projectId, req.user!.id, {
      scopeType: body.scopeType,
      days: body.days,
      milestoneId: body.milestoneId,
      includeReviews: body.includeReviews,
    });

    res.json(report);
  })
);

reportRouter.get(
  '/projects/:id/ai-reports',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    await assertProjectMembership(projectId, req.user!.id, false);

    const reports = await prisma.progressReport.findMany({
      where: { projectId },
      select: {
        id: true,
        projectId: true,
        scopeType: true,
        milestoneId: true,
        dateFrom: true,
        dateTo: true,
        includeReviews: true,
        source: true,
        createdAt: true,
        createdBy: { select: { id: true, name: true, avatarColor: true } },
        milestone: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json(reports);
  })
);

reportRouter.get(
  '/projects/:id/ai-reports/:reportId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const reportId = String(req.params.reportId);
    await assertProjectMembership(projectId, req.user!.id, false);

    const report = await prisma.progressReport.findFirst({
      where: { id: reportId, projectId },
      include: {
        createdBy: { select: { id: true, name: true, avatarColor: true } },
        milestone: { select: { id: true, title: true } },
      },
    });
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo tiến độ');
    }
    res.json(report);
  })
);

reportRouter.delete(
  '/projects/:id/ai-reports/:reportId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const reportId = String(req.params.reportId);
    await assertProjectMembership(projectId, req.user!.id, true);

    const existing = await prisma.progressReport.findFirst({
      where: { id: reportId, projectId },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo tiến độ');
    }

    await prisma.progressReport.delete({ where: { id: reportId } });
    res.status(204).send();
  })
);
