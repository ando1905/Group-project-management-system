import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { computeSuggestedScore } from '../services/analytics.service.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Team Reviews & Anonymity Protection API', () => {
  let leaderToken = '';
  let memberToken = '';
  let leaderId = '';
  let memberId = '';
  let m2Id = '';

  beforeAll(async () => {
    await seedDatabase(prisma);
    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    const leader = users.find((u) => u.role === 'LEADER')!;
    const member = users.find((u) => u.role === 'MEMBER')!;
    leaderId = leader.id;
    memberId = member.id;

    const milestones = await prisma.milestone.findMany({ orderBy: { startDate: 'asc' } });
    m2Id = milestones[1].id;

    const lRes = await request(app).post('/api/auth/demo-login').send({ userId: leader.id });
    const mRes = await request(app).post('/api/auth/demo-login').send({ userId: member.id });
    leaderToken = lRes.body.token;
    memberToken = mRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('computes transparent suggested score formula accurately', () => {
    expect(computeSuggestedScore(0, 0, 0)).toBeNull();
    expect(computeSuggestedScore(4, 4, 4)).toBe(10);
    expect(computeSuggestedScore(4, 2, 1)).toBe(5); // (0.5*0.6 + 0.5*0.4)*10 = 5.0
  });

  it('strictly hides reviewer identity in GET /api/reviews and ActivityLog when isAnonymous = true', async () => {
    const putRes = await request(app)
      .put('/api/reviews')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        milestoneId: m2Id,
        reviewType: 'MEMBER_TO_LEADER',
        targetUserId: leaderId,
        score: 8.5,
        progressRating: 'ON_TRACK',
        comment: 'Góp ý ẩn danh: nên chia nhỏ task backend hơn',
        isAnonymous: true,
      });
    expect(putRes.status).toBe(200);

    // Leader fetches reviews -> MUST NOT see reviewerId or member's real name
    const leaderView = await request(app)
      .get(`/api/reviews?milestoneId=${m2Id}`)
      .set('Authorization', `Bearer ${leaderToken}`);
    expect(leaderView.status).toBe(200);
    const anonFeedback = leaderView.body.memberToLeaderReviews.find(
      (r: { comment: string }) => r.comment.includes('Góp ý ẩn danh')
    );
    expect(anonFeedback).toBeDefined();
    expect(anonFeedback.reviewerId).toBeNull();
    expect(anonFeedback.reviewerName).toBe('Thành viên ẩn danh');

    // ActivityLog must have actorId = null
    const log = await prisma.activityLog.findFirst({
      where: { entityId: putRes.body.id, action: 'REVIEW_SUBMITTED' },
    });
    expect(log).toBeTruthy();
    expect(log!.actorId).toBeNull();
  });

  it('blocks MEMBER from submitting LEADER_TO_MEMBER review (403) and exports Markdown', async () => {
    const forbidden = await request(app)
      .put('/api/reviews')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        milestoneId: m2Id,
        reviewType: 'LEADER_TO_MEMBER',
        targetUserId: memberId,
        score: 10,
        progressRating: 'EXCEEDED',
        comment: 'Self-grading as leader',
      });
    expect(forbidden.status).toBe(403);

    const exportRes = await request(app)
      .get(`/api/reviews/export?milestoneId=${m2Id}`)
      .set('Authorization', `Bearer ${leaderToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.markdown).toContain('# Bảng Đánh giá Nội bộ Nhóm');
    expect(exportRes.body.markdown).toContain('Thành viên ẩn danh');
  });
});
