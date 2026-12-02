import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Milestones, Tasks, Comments, Tool Usages & Auto Activity Logs', () => {
  let leaderToken = '';
  let memberToken = '';
  let memberId = '';
  let otherMemberId = '';

  beforeAll(async () => {
    await seedDatabase(prisma);
    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    const leader = users.find((u) => u.role === 'LEADER')!;
    const members = users.filter((u) => u.role === 'MEMBER');
    memberId = members[0].id;
    otherMemberId = members[1].id;

    const lRes = await request(app).post('/api/auth/demo-login').send({ userId: leader.id });
    const mRes = await request(app).post('/api/auth/demo-login').send({ userId: memberId });
    leaderToken = lRes.body.token;
    memberToken = mRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('enforces LEADER-only milestone mutations and computes progressPercent', async () => {
    const mForbidden = await request(app)
      .post('/api/milestones')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Blocked Milestone' });
    expect(mForbidden.status).toBe(403);

    const listRes = await request(app)
      .get('/api/milestones')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(3);
    expect(listRes.body[0].progressPercent).toBe(100);
  });

  it('auto-logs create, status change (with completed_at lifecycle), assignee change, and dueDate change', async () => {
    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({
        title: 'Task kiểm thử Activity Log tự động',
        status: 'TODO',
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    const taskId = createRes.body.id;

    // Assign & change dueDate
    const dueIso = new Date(Date.now() + 2 * 86400000).toISOString();
    const patchRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ assigneeId: memberId, dueDate: dueIso });
    expect(patchRes.status).toBe(200);

    // Move to DONE -> completedAt set
    const doneRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'DONE' });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.completedAt).toBeTruthy();

    // Move back to IN_PROGRESS -> completedAt reset to null (Review Focus #3)
    const reopenRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.completedAt).toBeNull();

    // Add comment & tool usage
    const commentRes = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ content: 'Đã kiểm tra xong transaction log' });
    expect(commentRes.status).toBe(201);

    const toolRes = await request(app)
      .post(`/api/tasks/${taskId}/tools`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ toolName: 'Postman', category: 'DEV', purpose: 'Test PATCH task status' });
    expect(toolRes.status).toBe(201);

    const logs = await prisma.activityLog.findMany({
      where: { entityId: taskId },
      select: { action: true },
    });
    const actions = logs.map((l) => l.action);
    expect(actions).toContain('TASK_CREATED');
    expect(actions).toContain('TASK_ASSIGNED');
    expect(actions).toContain('TASK_DUE_DATE_CHANGED');
    expect(actions).toContain('TASK_STATUS_CHANGED');
    expect(actions).toContain('COMMENT_ADDED');
    expect(actions).toContain('TOOL_USAGE_LOGGED');
  });

  it('prevents MEMBER from modifying or deleting another member task (403)', async () => {
    const otherTask = await prisma.task.findFirst({
      where: { assigneeId: otherMemberId },
    });
    expect(otherTask).toBeTruthy();

    const patchRes = await request(app)
      .patch(`/api/tasks/${otherTask!.id}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'DONE' });
    expect(patchRes.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/tasks/${otherTask!.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(delRes.status).toBe(403);
  });
});
