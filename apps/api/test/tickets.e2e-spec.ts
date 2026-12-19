import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { API, createTestApp, unique } from './test-app';

type Server = ReturnType<INestApplication['getHttpServer']>;

describe('Tickets, tenancy and lifecycle (e2e)', () => {
  let app: INestApplication;
  let http: Server;

  let adminAToken: string;
  let staffAToken: string;
  let staffAId: string;
  let s1Token: string;
  let s1Id: string;
  let s2Token: string;
  let adminBToken: string;
  let categoryId: string;

  let t1Id: string; // student 1's ticket — goes through the full lifecycle
  let t1Ref: string;
  let t2Id: string; // student 2's ticket

  const PASSWORD = 'Passw0rd!2026';

  async function signup(name: string) {
    const res = await request(http)
      .post(`${API}/auth/signup`)
      .send({
        institutionName: name,
        adminEmail: `${unique('admin')}@e2e.edu`,
        password: PASSWORD,
        fullName: 'Test Admin',
      })
      .expect(201);
    return res.body;
  }

  async function login(email: string) {
    const res = await request(http)
      .post(`${API}/auth/login`)
      .send({ email, password: PASSWORD })
      .expect(201);
    return res.body as { accessToken: string; user: { id: string } };
  }

  function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  beforeAll(async () => {
    app = await createTestApp();
    http = app.getHttpServer();

    // Institution A: admin + staff + 2 students
    const instA = await signup('E2E University A');
    adminAToken = instA.accessToken;

    const staffEmail = `${unique('staff')}@e2e.edu`;
    await request(http)
      .post(`${API}/users`)
      .set(auth(adminAToken))
      .send({
        email: staffEmail,
        password: PASSWORD,
        role: 'STAFF',
        firstName: 'Sam',
        lastName: 'Staff',
      })
      .expect(201);
    const staffLogin = await login(staffEmail);
    staffAToken = staffLogin.accessToken;
    staffAId = staffLogin.user.id;

    const s1Email = `${unique('s1')}@e2e.edu`;
    const s2Email = `${unique('s2')}@e2e.edu`;
    for (const [email, firstName] of [
      [s1Email, 'Sue'],
      [s2Email, 'Sid'],
    ] as Array<[string, string]>) {
      await request(http)
        .post(`${API}/users`)
        .set(auth(adminAToken))
        .send({
          email,
          password: PASSWORD,
          role: 'STUDENT',
          firstName,
          lastName: 'Student',
        })
        .expect(201);
    }
    const l1 = await login(s1Email);
    s1Token = l1.accessToken;
    s1Id = l1.user.id;
    const l2 = await login(s2Email);
    s2Token = l2.accessToken;

    // A category to file tickets under (24h SLA). Signup already provisions the
    // starter set, so reuse the seeded 'examinations' category (24h) rather than
    // creating a duplicate that would collide with it.
    const cats = await request(http)
      .get(`${API}/categories`)
      .set(auth(adminAToken))
      .expect(200);
    const catList = (Array.isArray(cats.body) ? cats.body : cats.body.data) as Array<{
      id: string;
      slug: string;
      defaultSlaHours: number;
    }>;
    const examinations = catList.find((c) => c.slug === 'examinations');
    expect(examinations?.defaultSlaHours).toBe(24);
    categoryId = examinations!.id;

    // Institution B for cross-tenant checks
    const instB = await signup('E2E University B');
    adminBToken = instB.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('student creates a ticket: server sets ref, dueAt, createdById', async () => {
    const res = await request(http)
      .post(`${API}/tickets`)
      .set(auth(s1Token))
      .send({
        title: 'Exam hall allotment clash on 12 Dec',
        description: 'My seat appears in two halls at the same time.',
        categoryId,
        priority: 'HIGH',
      })
      .expect(201);

    const t = res.body;
    t1Id = t.id;
    t1Ref = t.ref;
    expect(t.ref).toMatch(/^CD-\d{4}-\d{5}$/);
    expect(t.status).toBe('OPEN');
    expect(t.createdById).toBe(s1Id);
    expect(new Date(t.dueAt).getTime() - new Date(t.createdAt).getTime()).toBe(
      24 * 3_600_000,
    );

    const detail = await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(s1Token))
      .expect(200);
    expect(detail.body.events.map((e: { type: string }) => e.type)).toContain(
      'CREATED',
    );
    expect(Array.isArray(detail.body.comments)).toBe(true);
  });

  it('a second student creates their own ticket', async () => {
    const res = await request(http)
      .post(`${API}/tickets`)
      .set(auth(s2Token))
      .send({
        title: 'Result for CS302 not published',
        description: 'The result is still pending three weeks after the exam.',
        categoryId,
      })
      .expect(201);
    t2Id = res.body.id;
    expect(res.body.ref).not.toBe(t1Ref); // sequence advanced
  });

  it("student gets 404 on another student's ticket", async () => {
    await request(http)
      .get(`${API}/tickets/${t2Id}`)
      .set(auth(s1Token))
      .expect(404);
  });

  it('scope=all silently downgrades to mine for students', async () => {
    const res = await request(http)
      .get(`${API}/tickets?scope=all`)
      .set(auth(s1Token))
      .expect(200);
    expect(res.body.meta.total).toBe(1);
    expect(
      res.body.data.every(
        (t: { createdById: string }) => t.createdById === s1Id,
      ),
    ).toBe(true);

    const staffRes = await request(http)
      .get(`${API}/tickets?scope=all`)
      .set(auth(staffAToken))
      .expect(200);
    expect(staffRes.body.meta.total).toBe(2);
    expect(staffRes.body.meta).toEqual({
      total: 2,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
  });

  it('cross-tenant: institution B gets 404 on institution A ticket ids', async () => {
    await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(adminBToken))
      .expect(404);
    const list = await request(http)
      .get(`${API}/tickets?scope=all`)
      .set(auth(adminBToken))
      .expect(200);
    expect(list.body.meta.total).toBe(0);
  });

  it('staff assignment acknowledges the ticket (OPEN -> IN_PROGRESS) and notifies', async () => {
    const res = await request(http)
      .patch(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .send({ assignedToId: staffAId })
      .expect(200);
    expect(res.body.status).toBe('IN_PROGRESS');
    expect(res.body.assignedToId).toBe(staffAId);

    const types =
      res.body &&
      (
        await request(http)
          .get(`${API}/tickets/${t1Id}`)
          .set(auth(staffAToken))
          .expect(200)
      ).body.events.map((e: { type: string }) => e.type);
    expect(types).toContain('ASSIGNED');
    expect(types).toContain('STATUS_CHANGED');

    const notif = await request(http)
      .get(`${API}/notifications?unreadOnly=true`)
      .set(auth(staffAToken))
      .expect(200);
    expect(
      notif.body.data.some(
        (n: { type: string }) => n.type === 'TICKET_ASSIGNED',
      ),
    ).toBe(true);
  });

  // The assignee picker is the one user read a desk role needs, and `GET /users`
  // is ADMIN-only because it is the management surface. Without this route the
  // picker renders a single dead "Unassigned" option for every staff member.
  it('GET /tickets/assignees gives desk staff a roster, and nothing more', async () => {
    const res = await request(http)
      .get(`${API}/tickets/assignees`)
      .set(auth(staffAToken))
      .expect(200);

    const roster = res.body as Array<Record<string, unknown>>;
    expect(roster.length).toBeGreaterThan(0);
    expect(roster.map((u) => u.id)).toContain(staffAId);
    expect(roster.every((u) => u.role === 'STAFF' || u.role === 'ADMIN')).toBe(true);
    expect(Object.keys(roster[0]).sort()).toEqual([
      'avatarUrl',
      'email',
      'firstName',
      'id',
      'lastName',
      'role',
    ]);
    expect(roster[0]).not.toHaveProperty('passwordHash');
  });

  it('GET /tickets/assignees is refused for students and hides other tenants', async () => {
    await request(http)
      .get(`${API}/tickets/assignees`)
      .set(auth(s1Token))
      .expect(403);

    const other = await request(http)
      .get(`${API}/tickets/assignees`)
      .set(auth(adminBToken))
      .expect(200);
    expect((other.body as Array<{ id: string }>).map((u) => u.id)).not.toContain(staffAId);
  });

  it('GET /users stays admin-only now that assignees has its own route', async () => {
    await request(http).get(`${API}/users`).set(auth(staffAToken)).expect(403);
    await request(http).get(`${API}/users`).set(auth(adminAToken)).expect(200);
  });

  it('GET /institution serves branding to every role but keeps the counter and config back', async () => {
    // The portal chrome renders the logo and brand colour for students too, so a
    // 403 here was a failed request on every page load for every non-admin.
    for (const token of [s1Token, staffAToken, adminAToken]) {
      const res = await request(http)
        .get(`${API}/institution`)
        .set(auth(token))
        .expect(200);
      expect(res.body.name).toBeTruthy();
      expect(res.body.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
      // ticketSeq backs CD-<year>-<n>; publishing it makes refs predictable.
      expect(res.body).not.toHaveProperty('ticketSeq');
    }

    const student = await request(http)
      .get(`${API}/institution`)
      .set(auth(s1Token))
      .expect(200);
    expect(student.body).not.toHaveProperty('plan');
    expect(student.body).not.toHaveProperty('settings');

    const admin = await request(http)
      .get(`${API}/institution`)
      .set(auth(adminAToken))
      .expect(200);
    expect(admin.body.plan).toBeTruthy();
  });

  it('PATCH /institution stays admin-only', async () => {
    await request(http)
      .patch(`${API}/institution`)
      .set(auth(staffAToken))
      .send({ name: 'Renamed by staff' })
      .expect(403);
    await request(http)
      .patch(`${API}/institution`)
      .set(auth(s1Token))
      .send({ name: 'Renamed by a student' })
      .expect(403);
  });

  it('staff comments set firstReplyAt; internal notes stay hidden from students', async () => {
    await request(http)
      .post(`${API}/tickets/${t1Id}/comments`)
      .set(auth(staffAToken))
      .send({
        body: 'Checking with the examinations office.',
        isInternal: true,
      })
      .expect(201);

    await request(http)
      .post(`${API}/tickets/${t1Id}/comments`)
      .set(auth(staffAToken))
      .send({ body: 'Your allotment is Hall B — the Hall C list was a draft.' })
      .expect(201);

    const asStudent = await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(s1Token))
      .expect(200);
    expect(asStudent.body.comments).toHaveLength(1);
    expect(asStudent.body.comments[0].body).toContain('Hall B');
    expect(new Date(asStudent.body.firstReplyAt).getTime()).not.toBeNaN();
  });

  it('students cannot post internal notes', async () => {
    await request(http)
      .post(`${API}/tickets/${t1Id}/comments`)
      .set(auth(s1Token))
      .send({ body: 'sneaky internal note', isInternal: true })
      .expect(403);
  });

  it('rejects illegal status transitions (OPEN -> CLOSED)', async () => {
    await request(http)
      .patch(`${API}/tickets/${t2Id}`)
      .set(auth(staffAToken))
      .send({ status: 'CLOSED' })
      .expect(400);
  });

  it('rating is rejected before resolution and for non-authors', async () => {
    // author of t2 tries to rate while still OPEN
    await request(http)
      .post(`${API}/tickets/${t2Id}/rate`)
      .set(auth(s2Token))
      .send({ rating: 5 })
      .expect(400);
    // student 2 tries to rate student 1's ticket
    await request(http)
      .post(`${API}/tickets/${t1Id}/rate`)
      .set(auth(s2Token))
      .send({ rating: 5 })
      .expect(403);
  });

  it('staff resolves; student rates; reopen works within 7 days', async () => {
    const resolved = await request(http)
      .patch(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .send({ status: 'RESOLVED' })
      .expect(200);
    expect(resolved.body.resolvedAt).not.toBeNull();

    const rated = await request(http)
      .post(`${API}/tickets/${t1Id}/rate`)
      .set(auth(s1Token))
      .send({ rating: 5, comment: 'Sorted out quickly, thank you!' })
      .expect(201);
    expect(rated.body.rating).toBe(5);

    const reopened = await request(http)
      .patch(`${API}/tickets/${t1Id}`)
      .set(auth(s1Token))
      .send({ status: 'OPEN' })
      .expect(200);
    expect(reopened.body.status).toBe('OPEN');
    expect(reopened.body.resolvedAt).toBeNull();

    const detail = await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .expect(200);
    const types = detail.body.events.map((e: { type: string }) => e.type);
    for (const expected of [
      'CREATED',
      'ASSIGNED',
      'STATUS_CHANGED',
      'COMMENTED',
      'RATED',
    ]) {
      expect(types).toContain(expected);
    }
  });

  it('soft delete + restore round-trips', async () => {
    await request(http)
      .delete(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .expect(204);
    await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .expect(404);

    const restored = await request(http)
      .post(`${API}/tickets/${t1Id}/restore`)
      .set(auth(staffAToken))
      .expect(201);
    expect(restored.body.deletedAt).toBeNull();
    await request(http)
      .get(`${API}/tickets/${t1Id}`)
      .set(auth(staffAToken))
      .expect(200);
  });

  it('announcements: students see PUBLISHED only', async () => {
    const draft = await request(http)
      .post(`${API}/announcements`)
      .set(auth(staffAToken))
      .send({ title: 'Draft: exam timetable', body: 'Not ready yet.' })
      .expect(201);
    expect(draft.body.status).toBe('DRAFT');

    const asStudentDraft = await request(http)
      .get(`${API}/announcements`)
      .set(auth(s1Token))
      .expect(200);
    expect(asStudentDraft.body.data).toHaveLength(0);

    await request(http)
      .post(`${API}/announcements/${draft.body.id}/publish`)
      .set(auth(staffAToken))
      .expect(201);

    const asStudent = await request(http)
      .get(`${API}/announcements`)
      .set(auth(s1Token))
      .expect(200);
    expect(asStudent.body.data).toHaveLength(1);
    expect(asStudent.body.data[0]).toMatchObject({
      status: 'PUBLISHED',
      title: 'Draft: exam timetable',
    });
    expect(asStudent.body.data[0].publishedAt).not.toBeNull();

    await request(http)
      .post(`${API}/announcements`)
      .set(auth(s1Token))
      .send({ title: 'Students cannot post', body: 'nope' })
      .expect(403);
  });

  it('GET /tickets/metrics returns the documented shape with 14-day trend', async () => {
    await request(http)
      .get(`${API}/tickets/metrics`)
      .set(auth(s1Token))
      .expect(403); // STAFF+ only

    const res = await request(http)
      .get(`${API}/tickets/metrics`)
      .set(auth(staffAToken))
      .expect(200);
    const m = res.body;
    expect(m).toEqual({
      total: 2,
      open: expect.any(Number),
      inProgress: expect.any(Number),
      pendingStudent: expect.any(Number),
      resolved: expect.any(Number),
      closed: expect.any(Number),
      slaBreached: expect.any(Number),
      unassigned: expect.any(Number),
      avgResolutionHours: expect.any(Number),
      avgFirstReplyHours: expect.any(Number),
      avgRating: expect.any(Number),
      byCategory: expect.any(Array),
      byPriority: expect.any(Array),
      trend: expect.any(Array),
    });
    expect(m.trend).toHaveLength(14);
    expect(m.trend[13].date).toBe(new Date().toISOString().slice(0, 10));
    expect(
      m.trend.reduce(
        (sum: number, p: { created: number }) => sum + p.created,
        0,
      ),
    ).toBe(2);
    expect(m.byCategory[0]).toMatchObject({
      categoryId,
      name: 'Examinations',
      count: 2,
    });
    expect(m.avgRating).toBe(5);
  });

  it('validation rejects unknown body fields on ticket creation', async () => {
    const res = await request(http)
      .post(`${API}/tickets`)
      .set(auth(s1Token))
      .send({
        title: 'Injection attempt',
        description: 'Trying to set server-owned fields.',
        categoryId,
        institutionId: 'some-other-tenant',
      })
      .expect(400);
    expect(res.body.details.join(' ')).toContain('institutionId');
  });

  it('POST /internal/sla-sweep requires the X-Internal-Token header', async () => {
    await request(http).post(`${API}/internal/sla-sweep`).expect(401);
    await request(http)
      .post(`${API}/internal/sla-sweep`)
      .set('X-Internal-Token', 'wrong-token')
      .expect(401);
    const res = await request(http)
      .post(`${API}/internal/sla-sweep`)
      .set('X-Internal-Token', process.env.INTERNAL_TOKEN as string)
      .expect(200);
    expect(res.body).toEqual({
      marked: expect.any(Number),
      notified: expect.any(Number),
    });
  });
});
