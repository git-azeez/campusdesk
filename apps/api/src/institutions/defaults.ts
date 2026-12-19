import type { Prisma } from '@prisma/client';

/**
 * Canonical starter configuration for a newly onboarded institution.
 *
 * Signup MUST provision these: `Ticket.categoryId` is required and validated
 * against the tenant's own categories, so an institution created without them
 * cannot raise a single ticket. Academic departments are intentionally NOT
 * seeded — those are institution-specific and the admin adds them — but the
 * shared service desks every campus has are, so routing works on day one.
 */

type Tx = Prisma.TransactionClient;

export interface DefaultCategory {
  name: string;
  slug: string;
  description: string;
  icon: string;
  defaultSlaHours: number;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  {
    name: 'Syllabus & Curriculum',
    slug: 'syllabus-curriculum',
    description: 'Syllabus content, module descriptors, credit weighting and curriculum changes.',
    icon: 'book-open',
    defaultSlaHours: 72,
  },
  {
    name: 'Examinations',
    slug: 'examinations',
    description: 'Exam timetables, hall allotment, clashes, special arrangements and re-evaluation.',
    icon: 'calendar-check',
    defaultSlaHours: 24,
  },
  {
    name: 'Results & Grades',
    slug: 'results-grades',
    description: 'Missing, delayed or incorrect results, grade corrections and transcript requests.',
    icon: 'graduation-cap',
    defaultSlaHours: 24,
  },
  {
    name: 'Course Registration',
    slug: 'course-registration',
    description: 'Enrolment, electives, add/drop deadlines, waitlists and registration errors.',
    icon: 'clipboard-list',
    defaultSlaHours: 48,
  },
  {
    name: 'Fees & Payments',
    slug: 'fees-payments',
    description: 'Fee structure, payment failures, duplicate charges, refunds and scholarships.',
    icon: 'wallet',
    defaultSlaHours: 48,
  },
  {
    name: 'Admissions',
    slug: 'admissions',
    description: 'Application status, document verification, offer letters and transfer requests.',
    icon: 'user-plus',
    defaultSlaHours: 72,
  },
  {
    name: 'Hostel & Accommodation',
    slug: 'hostel-accommodation',
    description: 'Room allotment, maintenance, mess, utilities and accommodation complaints.',
    icon: 'bed-double',
    defaultSlaHours: 48,
  },
  {
    name: 'Library',
    slug: 'library',
    description: 'Borrowing, reservations, fines, e-resources and reading-room access.',
    icon: 'library',
    defaultSlaHours: 72,
  },
  {
    name: 'IT & Network',
    slug: 'it-network',
    description: 'Portal login, student email, campus Wi-Fi, devices and software licences.',
    icon: 'wifi',
    defaultSlaHours: 12,
  },
  {
    name: 'Grievance & Conduct',
    slug: 'grievance-conduct',
    description: 'Formal grievances, harassment reports, disciplinary matters and appeals.',
    icon: 'flag',
    defaultSlaHours: 24,
  },
];

export interface DefaultDepartment {
  name: string;
  code: string;
  description: string;
}

export const DEFAULT_DEPARTMENTS: DefaultDepartment[] = [
  { name: 'Registry', code: 'REG', description: 'Student records, enrolment and certification.' },
  { name: 'Examinations Office', code: 'EXAM', description: 'Timetables, hall allotment, marking and results.' },
  { name: 'Finance Office', code: 'FIN', description: 'Tuition fees, payments, refunds and scholarships.' },
  { name: 'Student Housing', code: 'HOUSE', description: 'Accommodation allotment and residential services.' },
  { name: 'Library', code: 'LIB', description: 'Collections, e-resources and reading rooms.' },
  { name: 'IT Services', code: 'IT', description: 'Portal, network, email and device support.' },
];

/**
 * Creates the starter categories and service departments for a tenant.
 * Must be called inside the same transaction that creates the institution, so a
 * partially provisioned tenant can never exist.
 */
export async function provisionTenantDefaults(tx: Tx, institutionId: string): Promise<void> {
  await tx.category.createMany({
    data: DEFAULT_CATEGORIES.map((category, index) => ({
      institutionId,
      name: category.name,
      slug: category.slug,
      description: category.description,
      icon: category.icon,
      defaultSlaHours: category.defaultSlaHours,
      isActive: true,
      sortOrder: index,
    })),
  });

  await tx.department.createMany({
    data: DEFAULT_DEPARTMENTS.map((department) => ({
      institutionId,
      name: department.name,
      code: department.code,
      description: department.description,
      isActive: true,
    })),
  });
}

/**
 * Backfills an existing tenant that was created before provisioning existed.
 * Idempotent: skips anything already present by slug/code.
 */
export async function ensureTenantDefaults(tx: Tx, institutionId: string): Promise<{ categories: number; departments: number }> {
  const [existingCategories, existingDepartments] = await Promise.all([
    tx.category.findMany({ where: { institutionId }, select: { slug: true } }),
    tx.department.findMany({ where: { institutionId }, select: { code: true } }),
  ]);
  const haveSlug = new Set(existingCategories.map((c) => c.slug));
  const haveCode = new Set(existingDepartments.map((d) => d.code));

  const missingCategories = DEFAULT_CATEGORIES.filter((c) => !haveSlug.has(c.slug));
  const missingDepartments = DEFAULT_DEPARTMENTS.filter((d) => !haveCode.has(d.code));

  if (missingCategories.length) {
    await tx.category.createMany({
      data: missingCategories.map((category, index) => ({
        institutionId,
        name: category.name,
        slug: category.slug,
        description: category.description,
        icon: category.icon,
        defaultSlaHours: category.defaultSlaHours,
        isActive: true,
        sortOrder: DEFAULT_CATEGORIES.length + index,
      })),
    });
  }

  if (missingDepartments.length) {
    await tx.department.createMany({
      data: missingDepartments.map((department) => ({
        institutionId,
        name: department.name,
        code: department.code,
        description: department.description,
        isActive: true,
      })),
    });
  }

  return { categories: missingCategories.length, departments: missingDepartments.length };
}
