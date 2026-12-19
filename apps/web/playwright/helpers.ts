import { expect, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * Shared helpers for the CampusDesk UAT suite.
 *
 * Selector policy: prefer accessible roles and visible labels. Everything in
 * `src/components/portal/SignupWizard.tsx`, `LoginForm.tsx`,
 * `src/components/portal/admin/**` (the /app/users screen) and
 * `src/components/ui/toast.tsx` has been read directly, so those selectors are
 * grounded in real markup. Selectors for the ticket and announcement screens
 * (owned by other agents) are intentionally tolerant regexes — see the
 * per-step comments in uat.spec.ts.
 */

export const CACHE_DIR = path.join(__dirname, '.cache');
export const ADMIN_STATE = path.join(CACHE_DIR, 'admin.json');
export const STAFF_STATE = path.join(CACHE_DIR, 'staff.json');
export const STUDENT_STATE = path.join(CACHE_DIR, 'student.json');

/**
 * Deterministic demo accounts seeded by the API. These must match
 * `apps/api/src/seed/data.ts` and `apps/api/prisma/bootstrap.ts` exactly — the
 * login page's own demo panel (`src/lib/portal/demoAccounts.ts`) is the other
 * consumer, and the two were allowed to drift once already.
 */
export const DEMO_PASSWORD = 'Northfield2026!';

export const DEMO = {
  code: 'northfield',
  admin: { email: 'alice.kamau@northfield.edu', password: DEMO_PASSWORD },
  staff: { email: 'margaret.nyambura@northfield.edu', password: DEMO_PASSWORD },
  student: { email: 'amara.okafor@student.northfield.edu', password: DEMO_PASSWORD },
};

/** A unique suffix so parallel CI runs never collide on emails or slugs. */
export function uniqueSuffix(): string {
  return Date.now().toString(36).slice(-6);
}

/** Local mirror of `slugify` from src/lib/format.ts for predictable slugs. */
export function slugifyLocal(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Walk the /signup wizard (SignupWizard.tsx) end to end.
 * Returns the institution code (slug) as shown on the success panel.
 */
export async function signUpInstitution(
  page: Page,
  input: { institutionName: string; fullName: string; email: string; password: string },
): Promise<string> {
  // /signup — step 1 of the wizard: institution details.
  await page.goto('/signup');
  await page.getByLabel('Institution name').fill(input.institutionName);
  // Country is an <input list="cd-countries"> datalist, not a <select>.
  await page.getByLabel('Country').fill('United Kingdom');
  await page.getByLabel('Website').fill('https://example.edu');
  await page.getByRole('button', { name: 'Continue' }).click();

  // /signup — step 2: the admin account.
  //
  // The password fields are addressed by id, not by label: `Field` renders the
  // required marker as an `aria-hidden` "*", which is correctly excluded from
  // the accessible name ("Password") but is still part of the label's
  // textContent ("Password*"). `getByLabel(..., { exact: true })` matches the
  // latter and so never resolves, while dropping `exact` matches both password
  // fields at once. The ids are stable and are what `htmlFor` already points at.
  await page.getByLabel('Your full name').fill(input.fullName);
  await page.getByLabel('Work email').fill(input.email);
  await page.locator('#signup-password').fill(input.password);
  await page.locator('#signup-confirm').fill(input.password);
  await page.getByRole('button', { name: 'Continue' }).click();

  // /signup — step 3: review. Read the desk code from the "Desk address" row so
  // the suite uses the slug the app actually computed rather than guessing it —
  // later steps sign in with this code, and a wrong guess looks like an auth bug.
  const deskAddress = page
    .getByText('Desk address', { exact: true })
    .locator('xpath=following-sibling::p[1]');
  await expect(deskAddress).toBeVisible();
  const shown = ((await deskAddress.textContent()) ?? '').trim().replace(/^\//, '');
  const code = shown || slugifyLocal(input.institutionName);

  await page.getByRole('button', { name: 'Create my service desk' }).click();

  // The wizard replaces the route with /app as soon as the mutation resolves.
  // The "… is live" success panel and its CTA are a transient state in between,
  // so wait on the URL rather than racing a button that may already be gone.
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  return code;
}

/** Sign in on /login (LoginForm.tsx) and wait for the portal dashboard. */
export async function signIn(
  page: Page,
  input: { email: string; password: string; code: string },
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(input.email);
  // Same reason as the user modal: the reveal toggle is "Show password", which
  // contains the field label, so getByLabel('Password') matches two elements.
  await page.locator('#login-password').fill(input.password);
  await page.getByLabel('Institution code').fill(input.code);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app/);
}

/**
 * Create a person from /app/users using the "Add person" modal
 * (src/components/portal/admin/UsersTable.tsx + UserFormModal.tsx — owned by
 * this workstream, so selectors are exact).
 */
export async function createPersonViaUsersPage(
  page: Page,
  input: { firstName: string; lastName: string; email: string; role: 'Student' | 'Staff'; password: string },
): Promise<void> {
  await page.goto('/app/users');
  await page.getByRole('button', { name: 'Add person' }).click();

  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible();
  await modal.getByLabel('First name').fill(input.firstName);
  await modal.getByLabel('Last name').fill(input.lastName);
  await modal.getByLabel('Email address').fill(input.email);
  await modal.getByLabel('Role').selectOption({ label: input.role });
  // Not getByLabel: PasswordField names its reveal toggle "Show temporary
  // password", which contains the field's own label, so a substring label query
  // matches the input and the toggle at once. The id is what htmlFor points at.
  await modal.locator('#user-password').fill(input.password);
  await modal.getByRole('button', { name: 'Add person' }).click();

  // Modal closes on success; the new row appears in the directory table.
  await expect(modal).toBeHidden();
  await expect(page.getByRole('cell', { name: input.lastName, exact: false }).first()).toBeVisible();
}
