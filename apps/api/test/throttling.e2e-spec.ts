import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { API, createTestApp } from './test-app';

describe('Credential-stuffing throttling (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a burst of login attempts with 429 (auth limit 10/min)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 14; i++) {
      const res = await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email: `bot${i}@brute.net`, password: 'guess-guess' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toContain(429);

    const res = await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email: 'bot@brute.net', password: 'guess' })
      .expect(429);
    expect(res.body).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
    });
  });

  it('rejects contact-form spam (public/contact limit 3/10min)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await request(app.getHttpServer())
        .post(`${API}/public/contact`)
        .send({
          name: 'Spam Bot',
          email: `spam${i}@bots.net`,
          message: 'buy cheap essays now',
        });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 3).every((s) => s === 201)).toBe(true);
    expect(statuses.slice(3)).toContain(429);
  });
});
