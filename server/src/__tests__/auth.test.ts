import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Auth, Registration & Users API', () => {
  let leaderId = '';
  let memberId = '';

  beforeAll(async () => {
    await seedDatabase(prisma);
    const users = await prisma.user.findMany();
    leaderId = users.find((u) => u.role === 'LEADER')!.id;
    memberId = users.find((u) => u.email === 'bao.tq@student.edu.vn')!.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('exposes auth config and lists demo users publicly without passwordHash', async () => {
    const cfgRes = await request(app).get('/api/auth/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.enableDemoMode).toBeTypeOf('boolean');

    const res = await request(app).get('/api/auth/demo-users');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(4);
    expect(res.body[0].passwordHash).toBeUndefined();
  });

  it('supports demo-login and returns valid JWT for /api/auth/me', async () => {
    const loginRes = await request(app)
      .post('/api/auth/demo-login')
      .send({ userId: leaderId });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTypeOf('string');
    expect(loginRes.body.user.role).toBe('LEADER');

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.id).toBe(leaderId);
  });

  it('authenticates with email/password and rejects invalid password', async () => {
    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bao.tq@student.edu.vn', password: 'demo1234' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.id).toBe(memberId);

    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bao.tq@student.edu.vn', password: 'wrong' });
    expect(badRes.status).toBe(401);
  });

  it('registers a new real user, rejects duplicate email (409), and allows subsequent login', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Vũ Thành Nam',
      email: 'nam.vt@student.edu.vn',
      password: 'password123',
      jobTitle: 'DevOps',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTypeOf('string');
    expect(regRes.body.user.role).toBe('MEMBER');

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Trùng Email',
      email: 'nam.vt@student.edu.vn',
      password: 'password123',
    });
    expect(dupRes.status).toBe(409);

    const loginNewRes = await request(app).post('/api/auth/login').send({
      email: 'nam.vt@student.edu.vn',
      password: 'password123',
    });
    expect(loginNewRes.status).toBe(200);
    expect(loginNewRes.body.user.email).toBe('nam.vt@student.edu.vn');

    // Update profile (name, jobTitle, avatarColor)
    const token = loginNewRes.body.token;
    const profRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Vũ Thành Nam (Pro)',
        jobTitle: 'Tech Lead',
        avatarColor: '#EC4899',
      });
    expect(profRes.status).toBe(200);
    expect(profRes.body.user.name).toBe('Vũ Thành Nam (Pro)');
    expect(profRes.body.user.avatarColor).toBe('#EC4899');

    // Change password: reject wrong current password, accept valid change
    const badPwd = await request(app)
      .patch('/api/auth/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'wrongpassword', newPassword: 'newpassword456' });
    expect(badPwd.status).toBe(400);

    const okPwd = await request(app)
      .patch('/api/auth/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'password123', newPassword: 'newpassword456' });
    expect(okPwd.status).toBe(200);

    const relogin = await request(app).post('/api/auth/login').send({
      email: 'nam.vt@student.edu.vn',
      password: 'newpassword456',
    });
    expect(relogin.status).toBe(200);
  });

  it('rejects unauthenticated requests to /api/users', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });
});
