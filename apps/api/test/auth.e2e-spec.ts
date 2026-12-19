import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { API, createTestApp, unique } from './test-app';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const email = `${unique('admin')}@test-uni.edu`;
  const password = 'Str0ngPassw0rd!';
  let tokens: { accessToken: string; refreshToken: string };

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /auth/signup creates institution + first ADMIN and returns tokens', async () => {
    const res = await request(app.getHttpServer())
      .post(`${API}/auth/signup`)
      .send({
        institutionName: 'Test University',
        adminEmail: email,
        password,
        fullName: 'Ada Admin',
      })
      .expect(201);

    expect(res.body.institution).toMatchObject({ name: 'Test University' });
    expect(res.body.institution.slug).toMatch(/^test-university/);
    expect(res.body.user).toMatchObject({ email, role: 'ADMIN' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toMatch(/^[0-9a-f]{64}$/);
    tokens = res.body;
  });

  // Regression: Ticket.categoryId is validated against the tenant's OWN
  // categories, so an institution created without the starter set cannot raise
  // a single ticket. Signup must provision them in the same transaction.
  it('POST /auth/signup provisions starter categories and departments', async () => {
    const res = await request(app.getHttpServer())
      .post(`${API}/auth/signup`)
      .send({
        institutionName: 'Provisioned University',
        adminEmail: `${unique('prov')}@test-uni.edu`,
        password,
        fullName: 'Ada Admin',
      })
      .expect(201);

    const token = res.body.accessToken as string;
    const unwrap = (body: unknown) =>
      Array.isArray(body) ? body : ((body as { data: unknown[] }).data ?? []);

    const categories = await request(app.getHttpServer())
      .get(`${API}/categories`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const categoryList = unwrap(categories.body) as Array<{ id: string; slug: string }>;
    expect(categoryList.length).toBeGreaterThanOrEqual(10);
    expect(categoryList.map((c) => c.slug)).toEqual(
      expect.arrayContaining(['results-grades', 'examinations', 'syllabus-curriculum']),
    );

    const departments = await request(app.getHttpServer())
      .get(`${API}/departments`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(unwrap(departments.body).length).toBeGreaterThanOrEqual(6);

    const ticket = await request(app.getHttpServer())
      .post(`${API}/tickets`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Result for CS302 not published',
        description: 'The CS302 result was due on 12 Dec and is still blank in the portal.',
        categoryId: categoryList[0].id,
        priority: 'HIGH',
      })
      .expect(201);
    expect(ticket.body.ref).toMatch(/^CD-\d{4}-\d{5}$/);
  });

  it('rejects signup bodies with unknown fields (forbidNonWhitelisted)', async () => {
    const res = await request(app.getHttpServer())
      .post(`${API}/auth/signup`)
      .send({
        institutionName: 'Evil University',
        adminEmail: `${unique('evil')}@test-uni.edu`,
        password,
        fullName: 'Eve Il',
        isAdminSuperUser: true,
      })
      .expect(400);
    expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    expect(res.body.details).toEqual(expect.any(Array));
    expect(res.body.details.join(' ')).toContain('isAdminSuperUser');
  });

  it('POST /auth/login rejects a wrong password and accepts the right one', async () => {
    await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password: 'wrong-password' })
      .expect(401);

    const res = await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password })
      .expect(201);
    expect(res.body.user.role).toBe('ADMIN');
    tokens = res.body;
  });

  it('GET /auth/me returns the user with institution', async () => {
    const res = await request(app.getHttpServer())
      .get(`${API}/auth/me`)
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(200);
    expect(res.body).toMatchObject({ email, role: 'ADMIN' });
    expect(res.body.institution.name).toBe('Test University');
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('rejects requests without / with a bad token', async () => {
    await request(app.getHttpServer()).get(`${API}/auth/me`).expect(401);
    await request(app.getHttpServer())
      .get(`${API}/auth/me`)
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
  });

  it('PATCH /auth/me updates the profile', async () => {
    const res = await request(app.getHttpServer())
      .patch(`${API}/auth/me`)
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .send({ firstName: 'Augusta', phone: '+441234567890' })
      .expect(200);
    expect(res.body.firstName).toBe('Augusta');
    expect(res.body.fullName).toContain('Augusta');
  });

  it('POST /auth/refresh rotates tokens; reusing the old one revokes ALL sessions', async () => {
    const old = tokens.refreshToken;
    const res = await request(app.getHttpServer())
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: old })
      .expect(200);
    expect(res.body.refreshToken).not.toBe(old);
    expect(res.body.accessToken).toEqual(expect.any(String));
    const rotated = res.body.refreshToken;

    // reuse of the revoked token
    await request(app.getHttpServer())
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: old })
      .expect(401);

    // reuse detection revoked every session — even the fresh token is dead
    await request(app.getHttpServer())
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: rotated })
      .expect(401);
  });

  it('POST /auth/logout revokes the presented token (204)', async () => {
    const login = await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password })
      .expect(201);

    await request(app.getHttpServer())
      .post(`${API}/auth/logout`)
      .send({ refreshToken: login.body.refreshToken })
      .expect(204);

    await request(app.getHttpServer())
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: login.body.refreshToken })
      .expect(401);
  });

  it('POST /auth/change-password forces re-login with the new password', async () => {
    const login = await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password })
      .expect(201);

    await request(app.getHttpServer())
      .post(`${API}/auth/change-password`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ currentPassword: password, newPassword: 'Ev3nStr0nger!x' })
      .expect(204);

    await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password })
      .expect(401);

    await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password: 'Ev3nStr0nger!x' })
      .expect(201);
  });
});
