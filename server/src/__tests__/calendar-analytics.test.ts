import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Calendar, ICS Export, Reminders, Analytics & Island API', () => {
  let leaderToken = '';
  let memberToken = '';
  let memberId = '';

  beforeAll(async () => {
    await seedDatabase(prisma);
    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    const leader = users.find((u) => u.role === 'LEADER')!;
    const member = users.find((u) => u.role === 'MEMBER')!;
    memberId = member.id;

    const lRes = await request(app).post('/api/auth/demo-login').send({ userId: leader.id });
    const mRes = await request(app).post('/api/auth/demo-login').send({ userId: member.id });
    leaderToken = lRes.body.token;
    memberToken = mRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns calendar agenda buckets and exports valid .ics feed', async () => {
    const calRes = await request(app)
      .get('/api/calendar?scope=team')
      .set('Authorization', `Bearer ${leaderToken}`);
    expect(calRes.status).toBe(200);
    expect(calRes.body.agenda.overdue.length).toBeGreaterThanOrEqual(3);
    expect(calRes.body.agenda.upcoming.length).toBeGreaterThanOrEqual(2);

    const icsRes = await request(app)
      .get('/api/calendar/export.ics?scope=team')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers['content-type']).toContain('text/calendar');
    expect(icsRes.text).toContain('BEGIN:VCALENDAR');
    expect(icsRes.text).toContain('BEGIN:VEVENT');
  });

  it('allows LEADER to send manual reminder (403 for MEMBER) and recipient to mark read', async () => {
    const task = await prisma.task.findFirst({ where: { assigneeId: memberId } });
    expect(task).toBeTruthy();

    const forbiddenRes = await request(app)
      .post('/api/reminders')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ taskId: task!.id, recipientId: memberId, message: 'No permission' });
    expect(forbiddenRes.status).toBe(403);

    const createRes = await request(app)
      .post('/api/reminders')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({
        taskId: task!.id,
        recipientId: memberId,
        message: 'Nhắc nhẹ chốt tiến độ trước 18h nhé!',
      });
    expect(createRes.status).toBe(201);

    const listRes = await request(app)
      .get('/api/reminders')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.unreadManualCount).toBeGreaterThanOrEqual(1);
    expect(listRes.body.autoAlerts.teamSummary).toBeUndefined();

    const leaderListRes = await request(app)
      .get('/api/reminders')
      .set('Authorization', `Bearer ${leaderToken}`);
    expect(leaderListRes.body.autoAlerts.teamSummary.overdueTasks.length).toBeGreaterThanOrEqual(3);

    const readRes = await request(app)
      .patch(`/api/reminders/${createRes.body.id}/read`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.isRead).toBe(true);
  });

  it('returns contribution metrics, tool analytics, and Progress Island snapshot', async () => {
    const [contribRes, toolsRes, islandRes, actRes] = await Promise.all([
      request(app).get('/api/analytics/contributions').set('Authorization', `Bearer ${leaderToken}`),
      request(app).get('/api/analytics/tools').set('Authorization', `Bearer ${leaderToken}`),
      request(app).get('/api/analytics/island').set('Authorization', `Bearer ${memberToken}`),
      request(app).get('/api/activities?limit=10').set('Authorization', `Bearer ${memberToken}`),
    ]);

    expect(contribRes.status).toBe(200);
    expect(contribRes.body.members).toHaveLength(4);
    expect(contribRes.body.summary.overdueTasks).toBeGreaterThanOrEqual(3);

    expect(toolsRes.status).toBe(200);
    expect(toolsRes.body.totalUsages).toBeGreaterThanOrEqual(12);
    expect(toolsRes.body.topTools.length).toBeGreaterThan(0);

    expect(islandRes.status).toBe(200);
    expect(islandRes.body.stage).toBeGreaterThanOrEqual(1);
    expect(islandRes.body.stage).toBeLessThanOrEqual(5);
    expect(islandRes.body.weather).toBe('CLOUDY'); // because seeded overdue tasks exist
    expect(islandRes.body.milestones).toHaveLength(3);
    expect(islandRes.body.builders).toHaveLength(4);

    expect(actRes.status).toBe(200);
    expect(actRes.body).toHaveLength(10);
  });
});
