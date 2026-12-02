import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Multi-Project & Invite Link Flow', () => {
  let aliceToken = '';
  let bobToken = '';
  let charlieToken = '';

  beforeAll(async () => {
    await seedDatabase(prisma);

    const aRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Leader',
      email: 'alice.mp@student.edu.vn',
      password: 'password123',
      jobTitle: 'Leader',
    });
    aliceToken = aRes.body.token;

    const bRes = await request(app).post('/api/auth/register').send({
      name: 'Bob Member',
      email: 'bob.mp@student.edu.vn',
      password: 'password123',
      jobTitle: 'Backend',
    });
    bobToken = bRes.body.token;

    const cRes = await request(app).post('/api/auth/register').send({
      name: 'Charlie Outsider',
      email: 'charlie.mp@student.edu.vn',
      password: 'password123',
    });
    charlieToken = cRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets a user create a project with invite link, another join via full URL, and blocks non-members', async () => {
    // New users start with 0 projects
    const emptyList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(emptyList.status).toBe(200);
    expect(emptyList.body).toHaveLength(0);

    // Alice creates a new project -> becomes LEADER
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'Đồ án AI Chẩn đoán Bệnh',
        description: 'Nhóm nghiên cứu Y sinh',
        projectType: 'RESEARCH',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.myRole).toBe('LEADER');
    expect(createRes.body.inviteCode).toBeTypeOf('string');
    const projectId = createRes.body.id;
    const oldCode = createRes.body.inviteCode;

    // Charlie (not joined) is blocked from accessing Alice's project
    const blockedRes = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${charlieToken}`)
      .set('X-Project-Id', projectId);
    expect(blockedRes.status).toBe(403);

    // Bob joins by pasting the full Invite URL
    const joinRes = await request(app)
      .post('/api/projects/join')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        inviteCodeOrLink: `https://group-project-management-system.vercel.app/join/${oldCode}`,
      });
    expect(joinRes.status).toBe(201);
    expect(joinRes.body.role).toBe('MEMBER');
    expect(joinRes.body.project.id).toBe(projectId);

    // Bob now sees the project in GET /api/projects and sees only 2 members in /api/users
    const bobProjects = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobProjects.body).toHaveLength(1);
    expect(bobProjects.body[0].myRole).toBe('MEMBER');

    // Personal project preferences are independent per member (Alice vs Bob)
    const aliceDue = new Date(Date.now() + 5 * 86400000).toISOString();
    const alicePref = await request(app)
      .patch(`/api/projects/${projectId}/my-preferences`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        priority: 'HIGH',
        dueDate: aliceDue,
        notes: 'Nộp báo cáo thầy Nam phòng B203',
        isCompleted: false,
      });
    expect(alicePref.status).toBe(200);
    expect(alicePref.body.myPriority).toBe('HIGH');

    const bobPref = await request(app)
      .patch(`/api/projects/${projectId}/my-preferences`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        priority: 'LOW',
        notes: 'Phần backend của mình xong rồi',
        isCompleted: true,
      });
    expect(bobPref.status).toBe(200);
    expect(bobPref.body.myIsCompleted).toBe(true);

    const aliceProjectsAfter = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceProjectsAfter.body[0].myPriority).toBe('HIGH');
    expect(aliceProjectsAfter.body[0].myIsCompleted).toBe(false);
    expect(aliceProjectsAfter.body[0].myNotes).toContain('thầy Nam');

    const bobProjectsAfter = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobProjectsAfter.body[0].myPriority).toBe('LOW');
    expect(bobProjectsAfter.body[0].myIsCompleted).toBe(true);

    const membersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${bobToken}`)
      .set('X-Project-Id', projectId);
    expect(membersRes.status).toBe(200);
    expect(membersRes.body).toHaveLength(2);

    // Alice regenerates invite code -> old code stops working
    const regenRes = await request(app)
      .post(`/api/projects/${projectId}/regenerate-invite`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.inviteCode).not.toBe(oldCode);

    const oldJoin = await request(app)
      .post('/api/projects/join')
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ inviteCodeOrLink: oldCode });
    expect(oldJoin.status).toBe(404);

    // Anti-IDOR check: Charlie creates his own project (becomes LEADER there)
    // and tries to read Alice's task or generate AI report for Alice's project -> BLOCKED!
    const charlieProj = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ name: 'Dự án của Charlie' });
    const charlieProjId = charlieProj.body.id;

    const aliceTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('X-Project-Id', projectId)
      .send({ title: 'Task bí mật của Alice' });
    expect(aliceTask.status).toBe(201);

    // A3: Reject assigning a non-member (Charlie) to Alice's project task
    const charlieUser = await prisma.user.findUniqueOrThrow({ where: { email: 'charlie.mp@student.edu.vn' } });
    const badAssign = await request(app)
      .patch(`/api/tasks/${aliceTask.body.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('X-Project-Id', projectId)
      .send({ assigneeId: charlieUser.id });
    expect(badAssign.status).toBe(400);

    // B2: Subtasks CRUD on Alice's task
    const subCreate = await request(app)
      .post(`/api/tasks/${aliceTask.body.id}/subtasks`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('X-Project-Id', projectId)
      .send({ title: 'Việc con 1' });
    expect(subCreate.status).toBe(201);

    const subToggle = await request(app)
      .patch(`/api/tasks/${aliceTask.body.id}/subtasks/${subCreate.body.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('X-Project-Id', projectId)
      .send({ isDone: true });
    expect(subToggle.status).toBe(200);
    expect(subToggle.body.isDone).toBe(true);

    const subDel = await request(app)
      .delete(`/api/tasks/${aliceTask.body.id}/subtasks/${subCreate.body.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .set('X-Project-Id', projectId);
    expect(subDel.status).toBe(200);

    // A1: Bob (MEMBER) sends MEMBER_TO_LEADER review to Alice (per-project LEADER)
    const aliceUser = await prisma.user.findUniqueOrThrow({ where: { email: 'alice.mp@student.edu.vn' } });
    const bobReview = await request(app)
      .put('/api/reviews')
      .set('Authorization', `Bearer ${bobToken}`)
      .set('X-Project-Id', projectId)
      .send({
        reviewType: 'MEMBER_TO_LEADER',
        targetUserId: aliceUser.id,
        score: 9.0,
        progressRating: 'ON_TRACK',
        comment: 'Alice điều phối dự án tự tạo rất tốt!',
        isAnonymous: true,
      });
    expect(bobReview.status).toBe(200);

    // B1: Global deadlines across all projects for Alice
    const myDeadlines = await request(app)
      .get('/api/projects/my-deadlines')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(myDeadlines.status).toBe(200);
    expect(myDeadlines.body.items.some((i: { projectId: string }) => i.projectId === projectId)).toBe(true);

    const idorTaskRes = await request(app)
      .get(`/api/tasks/${aliceTask.body.id}`)
      .set('Authorization', `Bearer ${charlieToken}`)
      .set('X-Project-Id', charlieProjId);
    expect(idorTaskRes.status).toBe(404);

    const idorReportRes = await request(app)
      .post(`/api/projects/${projectId}/ai-report`)
      .set('Authorization', `Bearer ${charlieToken}`)
      .set('X-Project-Id', charlieProjId)
      .send({ scopeType: 'DATE_RANGE', days: 7 });
    expect(idorReportRes.status).toBe(403);

    // Member management: Alice cannot leave as sole LEADER, promotes Bob, then leaves cleanly
    const soleLeave = await request(app)
      .post(`/api/projects/${projectId}/leave`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(soleLeave.status).toBe(400);

    const bobUser = await prisma.user.findUniqueOrThrow({ where: { email: 'bob.mp@student.edu.vn' } });
    const promoteRes = await request(app)
      .patch(`/api/projects/${projectId}/members/${bobUser.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ role: 'LEADER' });
    expect(promoteRes.status).toBe(200);

    const aliceLeave = await request(app)
      .post(`/api/projects/${projectId}/leave`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceLeave.status).toBe(200);

    // Bob (now LEADER) deletes the project cleanly
    const delProj = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(delProj.status).toBe(200);
  });
});
