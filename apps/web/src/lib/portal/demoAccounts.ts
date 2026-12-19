/**
 * Seeded demo accounts (SEED_DEMO=true).
 *
 * The demo tenant is **Northfield University** (slug `northfield`) — see the
 * repository README and `scripts/smoke.sh`. Keep this list in sync with
 * `apps/api/prisma/seed.ts`; the login page renders it so a reviewer can get
 * straight in without reading the seed script.
 */
export interface DemoAccount {
  role: string;
  email: string;
  password: string;
  blurb: string;
  /** Institution code offered on the login form for disambiguation. */
  institutionCode?: string;
}

export const DEMO_INSTITUTION = {
  name: 'Northfield University',
  slug: 'northfield',
  code: 'northfield',
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'Administrator',
    email: 'admin@northfield.test',
    password: 'Admin!2345',
    blurb: 'Full control: people, categories, departments, branding, SLA reports.',
    institutionCode: DEMO_INSTITUTION.code,
  },
  {
    role: 'Service desk staff',
    email: 'staff@northfield.test',
    password: 'Staff!2345',
    blurb: 'Triage queue: claim, assign, internal notes, resolve, publish announcements.',
    institutionCode: DEMO_INSTITUTION.code,
  },
  {
    role: 'Student',
    email: 'student@northfield.test',
    password: 'Student!2345',
    blurb: 'Own tickets only: raise, reply, rate. Reads announcements and the knowledge base.',
    institutionCode: DEMO_INSTITUTION.code,
  },
  {
    role: 'Platform owner',
    email: 'owner@campusdesk.eu',
    password: 'see SUPER_ADMIN_PASSWORD in .env',
    blurb: 'Cross-institution: create tenants, suspend and reactivate.',
  },
];
