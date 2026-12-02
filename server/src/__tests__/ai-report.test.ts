import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import {
  buildFallbackReport,
  collectProjectSnapshot,
  generateProjectAiReport,
} from '../services/aiReport.service.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('AI Progress Report Service & Endpoint', () => {
  let projectId = '';
  let leaderId = '';
  let leaderToken = '';
  let memberToken = '';
  let m1Id = '';

  beforeAll(async () => {
    const seeded = await seedDatabase(prisma);
    projectId = seeded.projectId;

    const users = await prisma.user.findMany();
    const leader = users.find((u) => u.role === 'LEADER')!;
    const member = users.find((u) => u.role === 'MEMBER')!;
    leaderId = leader.id;

    const milestones = await prisma.milestone.findMany({ orderBy: { startDate: 'asc' } });
    m1Id = milestones[0].id;

    const lRes = await request(app).post('/api/auth/demo-login').send({ userId: leader.id });
    const mRes = await request(app).post('/api/auth/demo-login').send({ userId: member.id });
    leaderToken = lRes.body.token;
    memberToken = mRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks MEMBER from calling POST /api/projects/:id/ai-report (403)', async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/ai-report`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ scopeType: 'DATE_RANGE', days: 7 });
    expect(res.status).toBe(403);
  });

  it('falls back cleanly to rule-based 5-section report when AI_API_KEY is empty (HTTP 200)', async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/ai-report`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ scopeType: 'DATE_RANGE', days: 7, includeReviews: false });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('FALLBACK');
    expect(res.body.contentJson.overdueAndUpcoming.overdue.length).toBeGreaterThanOrEqual(3);
    expect(res.body.contentJson.overdueAndUpcoming.upcoming.length).toBeGreaterThanOrEqual(2);
    expect(res.body.contentJson.toolTransparency.length).toBeGreaterThan(0);
    expect(
      res.body.contentJson.rulesAndNextSteps.ruleNotes.some((n: string) =>
        n.includes('chưa khai báo Nhật ký công cụ')
      )
    ).toBe(true);
    expect(res.body.contentMarkdown).toContain('## 3. Công việc quá hạn & sắp đến hạn');

    // Verify stored in history & readable by MEMBER
    const listRes = await request(app)
      .get(`/api/projects/${projectId}/ai-reports`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((r: { id: string }) => r.id === res.body.id)).toBe(true);

    const detailRes = await request(app)
      .get(`/api/projects/${projectId}/ai-reports/${res.body.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.contentMarkdown).toBe(res.body.contentMarkdown);
  });

  it('saves source = AI when AI provider succeeds and falls back when provider throws', async () => {
    const aiSaved = await generateProjectAiReport(
      projectId,
      leaderId,
      { scopeType: 'DATE_RANGE', days: 7 },
      async (snapshot) => buildFallbackReport(snapshot)
    );
    expect(aiSaved.source).toBe('AI');

    const fallbackSaved = await generateProjectAiReport(
      projectId,
      leaderId,
      { scopeType: 'DATE_RANGE', days: 7 },
      async () => {
        throw new Error('429 Quota exceeded');
      }
    );
    expect(fallbackSaved.source).toBe('FALLBACK');
  });

  it('never leaks anonymous reviewer identity in snapshot when includeReviews = true', async () => {
    // M1 has an anonymous review written by Lê Thu Hà
    const snapshot = await collectProjectSnapshot(projectId, {
      scopeType: 'MILESTONE',
      milestoneId: m1Id,
      includeReviews: true,
    });
    expect(snapshot.anonymizedReviews).toBeTruthy();
    const serialized = JSON.stringify(snapshot.anonymizedReviews);
    expect(serialized).not.toContain('Lê Thu Hà');
    expect(serialized).not.toContain('reviewerId');
  });
});
