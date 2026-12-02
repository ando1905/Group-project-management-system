import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Project Presets & Team Rules API', () => {
  let leaderToken = '';
  let memberToken = '';

  beforeAll(async () => {
    await seedDatabase(prisma);
    const users = await prisma.user.findMany();
    const leader = users.find((u) => u.role === 'LEADER')!;
    const member = users.find((u) => u.role === 'MEMBER')!;

    const lRes = await request(app).post('/api/auth/demo-login').send({ userId: leader.id });
    const mRes = await request(app).post('/api/auth/demo-login').send({ userId: member.id });
    leaderToken = lRes.body.token;
    memberToken = mRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('switches project preset non-destructively without altering task statuses or deleting rules', async () => {
    const tasksBefore = await prisma.task.findMany({ select: { id: true, status: true }, orderBy: { id: 'asc' } });
    const rulesBefore = await prisma.projectRule.count();

    const patchRes = await request(app)
      .patch('/api/project')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ projectType: 'RESEARCH', reminderLeadDays: 4 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.projectType).toBe('RESEARCH');
    expect(patchRes.body.kanbanLabels.IN_PROGRESS).toBe('Thực nghiệm');
    expect(patchRes.body.reminderLeadDays).toBe(4);

    const tasksAfter = await prisma.task.findMany({ select: { id: true, status: true }, orderBy: { id: 'asc' } });
    const rulesAfter = await prisma.projectRule.count();
    expect(tasksAfter).toEqual(tasksBefore);
    expect(rulesAfter).toBe(rulesBefore);

    // Switch to CUSTOM with custom labels
    const customRes = await request(app)
      .patch('/api/project')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({
        projectType: 'CUSTOM',
        kanbanLabels: {
          BACKLOG: 'Kho ý tưởng',
          TODO: 'Cần làm',
          IN_PROGRESS: 'Đang làm',
          IN_REVIEW: 'Kiểm tra',
          DONE: 'Xong',
        },
      });
    expect(customRes.status).toBe(200);
    expect(customRes.body.kanbanLabels.DONE).toBe('Xong');
  });

  it('blocks MEMBER from updating project settings or creating rules (403)', async () => {
    const pRes = await request(app)
      .patch('/api/project')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ projectType: 'PRESENTATION' });
    expect(pRes.status).toBe(403);

    const rRes = await request(app)
      .post('/api/rules')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Unauthorized rule' });
    expect(rRes.status).toBe(403);
  });

  it('applies preset starter rules without duplicating existing titles and tracks member acknowledgement', async () => {
    const apply1 = await request(app)
      .post('/api/rules/apply-preset')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ projectType: 'RESEARCH' });
    expect(apply1.status).toBe(200);
    expect(apply1.body.addedCount).toBe(2);

    const apply2 = await request(app)
      .post('/api/rules/apply-preset')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ projectType: 'RESEARCH' });
    expect(apply2.body.addedCount).toBe(0);

    const newRuleId = apply1.body.rules[0].id;
    const ackRes = await request(app)
      .post(`/api/rules/${newRuleId}/acknowledge`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.acknowledged).toBe(true);
    expect(ackRes.body.ackCount).toBe(1);
    expect(ackRes.body.totalMembers).toBe(4);
  });
});
