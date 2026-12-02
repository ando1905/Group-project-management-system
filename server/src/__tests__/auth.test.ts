import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

describe('Auth & Users API', () => {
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

  it('lists demo users publicly without passwordHash', async () => {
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

  it('rejects unauthenticated requests to /api/users', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });
});
