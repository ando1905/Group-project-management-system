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
  });
});
