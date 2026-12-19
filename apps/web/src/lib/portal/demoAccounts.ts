/**
 * Seeded demo accounts (SEED_DEMO=true).
 *
 * The demo tenant is **Northfield University** (slug `northfield`). These MUST
 * match `apps/api/src/seed/data.ts` and `bootstrap.ts` exactly: the login page
 * renders this list so a reviewer can get straight in, and an address that does
 * not exist in the seed is a guaranteed 401.
 */
export interface DemoAccount {
  role: string;
  email: string;
  password: string;
  blurb: string;
  /** Institution code offered on the login form for disambiguation. */
  institutionCode?: string;
}

/** Every seeded demo user shares this password — see apps/api/src/seed/data.ts. */
export const DEMO_PASSWORD = 'Northfield2026!';

export const DEMO_INSTITUTION = {
  name: 'Northfield University',
  slug: 'northfield',
  code: 'northfield',
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'Administrator',
    email: 'alice.kamau@northfield.edu',
    password: DEMO_PASSWORD,
    blurb: 'Full control: people, categories, departments, branding, SLA reports.',
    institutionCode: DEMO_INSTITUTION.code,
  },
  {
    role: 'Service desk staff',
    email: 'margaret.nyambura@northfield.edu',
    password: DEMO_PASSWORD,
    blurb: 'Triage queue: claim, assign, internal notes, resolve, publish announcements.',
    institutionCode: DEMO_INSTITUTION.code,
  },
  {
    role: 'Student',
    email: 'amara.okafor@student.northfield.edu',
    password: DEMO_PASSWORD,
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
