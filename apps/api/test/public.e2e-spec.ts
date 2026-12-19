import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { API, createTestApp } from './test-app';

describe('Public endpoints + health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health reports ok with db up', async () => {
    const res = await request(app.getHttpServer())
      .get(`${API}/health`)
      .expect(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(res.body.uptime).toEqual(expect.any(Number));
    expect(res.body.version).toEqual(expect.any(String));
  });

  it('POST /public/contact stores a legitimate lead and returns { id }', async () => {
    const res = await request(app.getHttpServer())
      .post(`${API}/public/contact`)
      .send({
        name: 'Prospective Registrar',
        email: 'registrar@some-college.edu',
        institutionName: 'Some College',
        role: 'ADMIN',
        message: 'We would like a demo of CampusDesk for our 4,000 students.',
      })
      .expect(201);
    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body.id).not.toBe('ignored');
  });

  it('silently discards honeypot submissions (website filled)', async () => {
    const res = await request(app.getHttpServer())
      .post(`${API}/public/contact`)
      .send({
        name: 'Bot',
        email: 'bot@spam.net',
        message: 'click my link for cheap tickets',
        website: 'http://spam.example',
      })
      .expect(201);
    expect(res.body.id).toBe('ignored');
  });

  it('GET /public/stats returns the documented aggregate shape', async () => {
    const res = await request(app.getHttpServer())
      .get(`${API}/public/stats`)
      .expect(200);
    expect(res.body).toEqual({
      institutions: expect.any(Number),
      ticketsResolved: expect.any(Number),
      avgResolutionHours: expect.any(Number),
      satisfaction: expect.any(Number),
    });
  });
});
