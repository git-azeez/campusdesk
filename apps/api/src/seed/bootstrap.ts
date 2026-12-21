/**
 * CampusDesk demo bootstrap. Compiled to dist/seed/bootstrap.js and executed
 * by the Docker CMD before the API starts. Idempotent:
 *  - runs only when SEED_DEMO=true
 *  - skips demo data when institutions already exist (prints a one-liner)
 *  - always ensures the env SUPER_ADMIN exists
 * Prints every demo credential to stdout at the end.
 */
import {
  Audience,
  NotificationType,
  PrismaClient,
  PublishStatus,
  Role,
  TicketPriority,
  TicketStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  ADMINS,
  ANNOUNCEMENTS,
  CATEGORIES,
  DEMO_PASSWORD,
  DEPARTMENTS,
  INSTITUTION,
  KB_ARTICLES,
  STAFF,
  STUDENTS,
  TICKETS,
  SeedTicket,
} from './data';

// The demo seed runs inside the production image (the container CMD executes
// bootstrap.js when SEED_DEMO=true), where devDependencies have been pruned —
// so it must not require anything outside `dependencies`. It previously used
// @faker-js/faker for seeded ints/bools and crash-looped the container with
// MODULE_NOT_FOUND. A deterministic mulberry32 PRNG gives the same stable
// demo data with zero dependencies.
let prngState = 42 >>> 0;
function rand(): number {
  prngState = (prngState + 0x6d2b79f5) >>> 0;
  let t = prngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function randInt(min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}
function randBool(): boolean {
  return rand() < 0.5;
}

const BCRYPT_ROUNDS = 10;

const USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
} as const;

export async function bootstrap(
  prisma: PrismaClient = new PrismaClient(),
): Promise<void> {
  await ensureSuperAdmin(prisma);

  if (process.env.SEED_DEMO !== 'true') {
    console.log('[seed] SEED_DEMO is not "true" — skipping demo data');
    return;
  }
  const existing = await prisma.institution.count();
  if (existing > 0) {
    console.log(
      `[seed] ${existing} institution(s) already exist — skipping demo seed`,
    );
    return;
  }

  console.log('[seed] Seeding demo institution "Northfield University"...');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);

  const institution = await prisma.institution.create({
    data: {
      name: INSTITUTION.name,
      slug: INSTITUTION.slug,
      website: INSTITUTION.website,
      supportEmail: INSTITUTION.supportEmail,
      primaryColor: INSTITUTION.primaryColor,
      address: INSTITUTION.address,
      country: INSTITUTION.country,
    },
  });

  const departments = new Map<string, string>();
  for (const d of DEPARTMENTS) {
    const created = await prisma.department.create({
      data: { institutionId: institution.id, ...d },
    });
    departments.set(d.code, created.id);
  }

  const categories = new Map<string, { id: string; slaHours: number }>();
  let sortOrder = 0;
  for (const c of CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        institutionId: institution.id,
        name: c.name,
        slug: c.slug,
        icon: c.icon,
        description: c.description,
        defaultSlaHours: c.defaultSlaHours,
        defaultDepartmentId: departments.get(c.departmentCode),
        sortOrder: sortOrder++,
      },
    });
    categories.set(c.slug, { id: created.id, slaHours: c.defaultSlaHours });
  }

  const admins: Array<{ id: string; email: string }> = [];
  for (const a of ADMINS) {
    const user = await prisma.user.create({
      data: {
        institutionId: institution.id,
        email: a.email,
        passwordHash,
        role: Role.ADMIN,
        firstName: a.firstName,
        lastName: a.lastName,
        fullName: `${a.firstName} ${a.lastName}`,
      },
      select: USER_SELECT,
    });
    admins.push({ id: user.id, email: user.email });
  }

  const staff: Array<{ id: string; email: string }> = [];
  for (const s of STAFF) {
    const user = await prisma.user.create({
      data: {
        institutionId: institution.id,
        email: s.email,
        passwordHash,
        role: Role.STAFF,
        firstName: s.firstName,
        lastName: s.lastName,
        fullName: `${s.firstName} ${s.lastName}`,
        departmentId: departments.get(s.departmentCode),
        externalRef: s.externalRef,
      },
      select: USER_SELECT,
    });
    staff.push({ id: user.id, email: user.email });
  }

  const students: Array<{ id: string; email: string }> = [];
  for (const s of STUDENTS) {
    const email = `${ascii(s.firstName)}.${ascii(s.lastName)}@student.northfield.edu`;
    const user = await prisma.user.create({
      data: {
        institutionId: institution.id,
        email,
        passwordHash,
        role: Role.STUDENT,
        firstName: s.firstName,
        lastName: s.lastName,
        fullName: `${s.firstName} ${s.lastName}`,
        program: s.program,
        yearOfStudy: s.yearOfStudy,
        externalRef: s.externalRef,
      },
      select: USER_SELECT,
    });
    students.push({ id: user.id, email: user.email });
  }

  // ---- tickets with realistic history -------------------------------------
  let seq = 0;
  for (const t of TICKETS) {
    await seedTicket(prisma, {
      institutionId: institution.id,
      ticket: t,
      ref: `CD-${new Date().getFullYear()}-${String(++seq).padStart(5, '0')}`,
      categoryId: categories.get(t.categorySlug)!.id,
      slaHours: categories.get(t.categorySlug)!.slaHours,
      departmentId: departments.get(
        CATEGORIES.find((c) => c.slug === t.categorySlug)!.departmentCode,
      ),
      studentId: students[t.studentIndex].id,
      staffId: t.staffIndex !== undefined ? staff[t.staffIndex].id : null,
    });
  }
  await prisma.institution.update({
    where: { id: institution.id },
    data: { ticketSeq: seq },
  });

  // ---- announcements -------------------------------------------------------
  const staffPool = [...admins, ...staff];
  for (const a of ANNOUNCEMENTS) {
    const published = a.status === 'PUBLISHED';
    await prisma.announcement.create({
      data: {
        institutionId: institution.id,
        title: a.title,
        body: a.body,
        status: published ? PublishStatus.PUBLISHED : PublishStatus.DRAFT,
        audience: a.departmentCode ? Audience.DEPARTMENT : Audience.ALL,
        departmentId: a.departmentCode
          ? departments.get(a.departmentCode)
          : null,
        isPinned: a.isPinned ?? false,
        authorId: staffPool[a.authorIndex].id,
        publishedAt: published ? daysAgo(a.daysAgo) : null,
      },
    });
  }

  // ---- knowledge base -------------------------------------------------------
  for (const k of KB_ARTICLES) {
    await prisma.knowledgeArticle.create({
      data: {
        institutionId: institution.id,
        categoryId: categories.get(k.categorySlug)?.id ?? null,
        title: k.title,
        slug: slugify(k.title),
        body: k.body,
        excerpt: k.excerpt,
        isPublished: true,
        views: randInt(12, 340),
        authorId:
          staffPool[randInt(0, staffPool.length - 1)].id,
      },
    });
  }

  // ---- a few account notifications -----------------------------------------
  for (const s of students.slice(0, 8)) {
    await prisma.notification.create({
      data: {
        userId: s.id,
        type: NotificationType.ACCOUNT,
        title: 'Welcome to the Northfield services desk',
        body: 'Raise a ticket any time — exams, fees, hostel, library or IT.',
        link: '/tickets/new',
      },
    });
  }

  printCredentials(
    admins.map((a) => a.email),
    staff.map((s) => s.email),
    students.map((s) => s.email),
  );
}

interface SeedTicketArgs {
  institutionId: string;
  ticket: SeedTicket;
  ref: string;
  categoryId: string;
  slaHours: number;
  departmentId: string | undefined;
  studentId: string;
  staffId: string | null;
}

async function seedTicket(
  prisma: PrismaClient,
  args: SeedTicketArgs,
): Promise<void> {
  const { ticket: t, studentId, staffId } = args;
  const createdAt = daysAgo(t.daysAgo + randInt(0, 20));
  const dueAt = new Date(createdAt.getTime() + args.slaHours * 3_600_000);

  const assignedAt =
    t.status === 'OPEN'
      ? null
      : new Date(createdAt.getTime() + 3_600_000 * (2 + (t.daysAgo % 5)));
  const resolvedAt =
    t.status === 'RESOLVED' || t.status === 'CLOSED'
      ? new Date(
          Math.min(
            Date.now(),
            assignedAt
              ? assignedAt.getTime() + 3_600_000 * (20 + (t.daysAgo % 30))
              : createdAt.getTime() + 3_600_000 * 48,
          ),
        )
      : null;
  const closedAt = t.status === 'CLOSED' ? addDays(resolvedAt!, 3) : null;

  const created = await prisma.ticket.create({
    data: {
      institutionId: args.institutionId,
      ref: args.ref,
      title: t.title,
      description: t.description,
      status: t.status as TicketStatus,
      priority: t.priority as TicketPriority,
      categoryId: args.categoryId,
      departmentId: args.departmentId ?? null,
      createdById: studentId,
      assignedToId: staffId,
      tags: t.tags ?? [],
      createdAt,
      dueAt,
      firstReplyAt: t.staffComment
        ? new Date(createdAt.getTime() + 3_600_000 * 6)
        : null,
      resolvedAt,
      closedAt,
      slaBreached: t.slaBreached ?? (dueAt < new Date() && !resolvedAt),
      rating: t.rating ?? null,
    },
  });

  const events: Array<{
    actorId: string | null;
    type: string;
    fromValue?: string | null;
    toValue?: string | null;
    createdAt: Date;
  }> = [{ actorId: studentId, type: 'CREATED', toValue: 'OPEN', createdAt }];

  if (assignedAt && staffId) {
    events.push({
      actorId: staffId,
      type: 'ASSIGNED',
      fromValue: null,
      toValue: staffId,
      createdAt: assignedAt,
    });
    events.push({
      actorId: staffId,
      type: 'STATUS_CHANGED',
      fromValue: TicketStatus.OPEN,
      toValue: TicketStatus.IN_PROGRESS,
      createdAt: assignedAt,
    });
    await prisma.notification.create({
      data: {
        userId: staffId,
        type: NotificationType.TICKET_ASSIGNED,
        title: `Ticket ${created.ref} assigned to you`,
        body: t.title,
        link: `/tickets/${created.id}`,
        readAt: randBool() ? new Date() : null,
      },
    });
  }
  if (t.status === 'PENDING_STUDENT') {
    events.push({
      actorId: staffId,
      type: 'STATUS_CHANGED',
      fromValue: TicketStatus.IN_PROGRESS,
      toValue: TicketStatus.PENDING_STUDENT,
      createdAt: addHours(assignedAt ?? createdAt, 24),
    });
  }
  if (resolvedAt) {
    events.push({
      actorId: staffId,
      type: 'STATUS_CHANGED',
      fromValue: TicketStatus.IN_PROGRESS,
      toValue: TicketStatus.RESOLVED,
      createdAt: resolvedAt,
    });
  }
  if (closedAt) {
    events.push({
      actorId: staffId,
      type: 'STATUS_CHANGED',
      fromValue: TicketStatus.RESOLVED,
      toValue: TicketStatus.CLOSED,
      createdAt: closedAt,
    });
  }
  if (t.rating) {
    events.push({
      actorId: studentId,
      type: 'RATED',
      toValue: String(t.rating),
      createdAt: addHours(resolvedAt ?? createdAt, 12),
    });
  }
  await prisma.ticketEvent.createMany({
    data: events.map((e) => ({ ...e, ticketId: created.id })),
  });

  if (t.studentComment) {
    await prisma.ticketComment.create({
      data: {
        ticketId: created.id,
        authorId: studentId,
        body: t.studentComment,
        createdAt: addHours(createdAt, 8),
      },
    });
    events.push({
      actorId: studentId,
      type: 'COMMENTED',
      createdAt: addHours(createdAt, 8),
    });
  }
  if (t.staffComment && staffId) {
    await prisma.ticketComment.create({
      data: {
        ticketId: created.id,
        authorId: staffId,
        body: t.staffComment,
        createdAt: addHours(createdAt, 14),
      },
    });
    await prisma.ticketEvent.create({
      data: {
        ticketId: created.id,
        actorId: staffId,
        type: 'COMMENTED',
        createdAt: addHours(createdAt, 14),
      },
    });
    await prisma.notification.create({
      data: {
        userId: studentId,
        type: NotificationType.TICKET_COMMENT,
        title: `New comment on ${created.ref}`,
        body: t.staffComment.slice(0, 140),
        link: `/tickets/${created.id}`,
        readAt: randBool() ? new Date() : null,
      },
    });
  }
  if (t.studentComment) {
    await prisma.ticketEvent.create({
      data: {
        ticketId: created.id,
        actorId: studentId,
        type: 'COMMENTED',
        createdAt: addHours(createdAt, 8),
      },
    });
  }
}

async function ensureSuperAdmin(prisma: PrismaClient): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    console.log(
      '[seed] SUPER_ADMIN_EMAIL/PASSWORD not set — skipping super admin',
    );
    return;
  }
  const existing = await prisma.user.findFirst({
    where: { email: email.toLowerCase(), role: Role.SUPER_ADMIN },
  });
  if (existing) {
    console.log(`[seed] SUPER_ADMIN ${email} already exists — skipping`);
    return;
  }
  const [firstName, ...rest] = email.split('@')[0].split(/[._-]+/);
  await prisma.user.create({
    data: {
      institutionId: null,
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      role: Role.SUPER_ADMIN,
      firstName: firstName || 'Platform',
      lastName: rest.join(' ') || 'Owner',
      fullName: 'Platform Owner',
    },
  });
  console.log(`[seed] Created SUPER_ADMIN ${email}`);
}

function printCredentials(
  adminEmails: string[],
  staffEmails: string[],
  studentEmails: string[],
): void {
  const superAdmin = process.env.SUPER_ADMIN_EMAIL;
  console.log(
    '\n================ CampusDesk demo credentials ================',
  );
  if (superAdmin) {
    console.log(
      `SUPER_ADMIN  ${superAdmin}  /  ${process.env.SUPER_ADMIN_PASSWORD}`,
    );
  }
  console.log(`All demo users share the password: ${DEMO_PASSWORD}\n`);
  console.log('ADMINS:');
  for (const e of adminEmails) console.log(`  ${e}`);
  console.log('STAFF:');
  for (const e of staffEmails) console.log(`  ${e}`);
  console.log('STUDENTS:');
  for (const e of studentEmails) console.log(`  ${e}`);
  console.log(
    '=============================================================\n',
  );
}

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 3_600_000);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 24 * 3_600_000);
}

function addHours(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 3_600_000);
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'article'
  );
}

/** Lowercase ASCII local-part: "Marín" -> "marin", "O'Sullivan" -> "osullivan". */
function ascii(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

// Direct execution (node dist/seed/bootstrap.js or ts-node src/seed/bootstrap.ts)
if (require.main === module) {
  const prisma = new PrismaClient();
  bootstrap(prisma)
    .catch((err) => {
      console.error('[seed] failed:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
