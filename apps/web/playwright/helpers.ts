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

/** Deterministic demo accounts seeded by the API (docs/CONTRACT.md). */
export const DEMO = {
  code: 'northfield',
  admin: { email: 'admin@northfield.test', password: 'Admin!2345' },
  staff: { email: 'staff@northfield.test', password: 'Staff!2345' },
  student: { email: 'student@northfield.test', password: 'Student!2345' },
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
  await page.getByLabel('Country').selectOption({ index: 5 });
  await page.getByLabel('Website').fill('https://example.edu');
  await page.getByRole('button', { name: 'Continue' }).click();

  // /signup — step 2: the admin account.
  await page.getByLabel('Your full name').fill(input.fullName);
  await page.getByLabel('Work email').fill(input.email);
  await page.getByLabel('Password', { exact: true }).fill(input.password);
  await page.getByLabel('Confirm password').fill(input.password);
  await page.getByRole('button', { name: 'Continue' }).click();

  // /signup — step 3: review and create.
  await page.getByRole('button', { name: 'Create my service desk' }).click();

  // /signup — success panel; the desk code is rendered inside a <code> element.
  const codeEl = page.locator('code.font-mono').first();
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.textContent())?.trim() ?? slugifyLocal(input.institutionName);

  await page.getByRole('link', { name: 'Go to my service desk' }).click();
  await expect(page).toHaveURL(/\/app$/);
  return code;
}

/** Sign in on /login (LoginForm.tsx) and wait for the portal dashboard. */
export async function signIn(
  page: Page,
  input: { email: string; password: string; code: string },
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(input.email);
  await page.getByLabel('Password').fill(input.password);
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
  await modal.getByLabel('Temporary password').fill(input.password);
  await modal.getByRole('button', { name: 'Add person' }).click();

  // Modal closes on success; the new row appears in the directory table.
  await expect(modal).toBeHidden();
  await expect(page.getByRole('cell', { name: input.lastName, exact: false }).first()).toBeVisible();
}
