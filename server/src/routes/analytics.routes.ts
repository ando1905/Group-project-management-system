import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  getContributionMetrics,
  getIslandSnapshot,
  getToolAnalytics,
} from '../services/analytics.service.js';

export const analyticsRouter = Router();

function parseFilter(query: Record<string, unknown>) {
  const milestoneId =
    typeof query.milestoneId === 'string' && query.milestoneId
      ? query.milestoneId
      : undefined;
  const daysNum = Number(query.days);
  const days = Number.isFinite(daysNum) && daysNum > 0 ? daysNum : undefined;
  return { milestoneId, days };
}

analyticsRouter.get(
  '/analytics/contributions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const data = await getContributionMetrics(project.id, parseFilter(req.query));
    res.json(data);
  })
);

analyticsRouter.get(
  '/analytics/tools',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const data = await getToolAnalytics(project.id, parseFilter(req.query));
    res.json(data);
  })
);

analyticsRouter.get(
  '/analytics/island',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const data = await getIslandSnapshot(project.id);
    res.json(data);
  })
);

analyticsRouter.get(
  '/activities',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const limitNum = Number(req.query.limit);
    const limit = Number.isFinite(limitNum) && limitNum > 0 ? Math.min(limitNum, 100) : 30;
    const daysNum = Number(req.query.days);
    const since =
      Number.isFinite(daysNum) && daysNum > 0
        ? new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000)
        : undefined;

    const logs = await prisma.activityLog.findMany({
      where: {
        projectId: project.id,
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      include: {
        actor: { select: { id: true, name: true, avatarColor: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json(logs);
  })
);
