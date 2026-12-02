import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { PROJECT_PRESETS } from '../config/presets.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Setup Stage Verification', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('defines all 4 project presets with 5 Kanban labels, recommended tools, and starter rules', () => {
    const keys = ['SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM'] as const;
    for (const key of keys) {
      const preset = PROJECT_PRESETS[key];
      expect(preset).toBeDefined();
      expect(Object.keys(preset.kanbanLabels).sort()).toEqual([
        'BACKLOG',
        'DONE',
        'IN_PROGRESS',
        'IN_REVIEW',
        'TODO',
      ]);
      expect(preset.recommendedTools.length).toBeGreaterThan(0);
      expect(preset.starterRules.length).toBeGreaterThan(0);
    }
  });

  it('connects to PostgreSQL via GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('runs seedDatabase idempotently with realistic demo data including overdue & upcoming tasks', async () => {
    await seedDatabase(prisma);
    const secondRun = await seedDatabase(prisma);

    expect(secondRun.usersCount).toBe(4);
    expect(secondRun.milestonesCount).toBe(3);
    expect(secondRun.tasksCount).toBe(16);

    const now = new Date();
    const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const [
      projectCount,
      overdueCount,
      upcomingCount,
      commentsCount,
      activityLogsCount,
      toolUsagesCount,
      rulesCount,
      reviewsCount,
      reportsCount,
    ] = await Promise.all([
      prisma.project.count(),
      prisma.task.count({
        where: { status: { not: 'DONE' }, dueDate: { lt: now } },
      }),
      prisma.task.count({
        where: { status: { not: 'DONE' }, dueDate: { gte: now, lte: inThreeDays } },
      }),
      prisma.comment.count(),
      prisma.activityLog.count(),
      prisma.taskToolUsage.count(),
      prisma.projectRule.count(),
      prisma.teamReview.count(),
      prisma.progressReport.count(),
    ]);

    expect(projectCount).toBe(1);
    expect(overdueCount).toBeGreaterThanOrEqual(3);
    expect(upcomingCount).toBeGreaterThanOrEqual(2);
    expect(commentsCount).toBeGreaterThanOrEqual(10);
    expect(activityLogsCount).toBeGreaterThanOrEqual(25);
    expect(toolUsagesCount).toBeGreaterThanOrEqual(12);
    expect(rulesCount).toBe(4);
    expect(reviewsCount).toBeGreaterThanOrEqual(10);
    expect(reportsCount).toBe(1);
  });
});
