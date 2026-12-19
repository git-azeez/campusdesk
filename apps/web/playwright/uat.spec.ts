import { expect, test } from '@playwright/test';
import {
  ADMIN_STATE,
  CACHE_DIR,
  DEMO,
  STAFF_STATE,
  STUDENT_STATE,
  createPersonViaUsersPage,
  signIn,
  signUpInstitution,
  uniqueSuffix,
} from './helpers';
import fs from 'node:fs';

/**
 * CampusDesk UAT — the full product loop, driven through the real UI.
 *
 * signup → admin creates staff + student → student raises a ticket → staff reply
 * and resolve → the author rates it → staff delete + Undo → staff publish an
 * announcement → the student sees it → a student is refused /app/users.
 *
 * The actor order is not cosmetic. The API rejects a rating from anyone who is
 * not the ticket's author, so the student raises the ticket that the student
 * later rates; an earlier draft of this suite had staff raising it and could
 * never have passed.
 *
 * Every selector below was read from the shipped markup (SignupWizard,
 * LoginForm, TicketForm, TicketDetail, ReplyComposer, RatingWidget,
 * AnnouncementComposer, UsersTable) or verified against a running production
 * build.
 */

test.describe.configure({ mode: 'serial' });

// Shared across the serial tests below.
const suffix = uniqueSuffix();
const institution = {
  name: `UAT Polytechnic ${suffix}`,
  adminName: 'Ada Coordinator',
  adminEmail: `ada.${suffix}@uat-poly.test`,
  password: `Passw0rd-${suffix}!`,
  code: '',
};
const staff = {
  firstName: 'Sam',
  lastName: `Officer${suffix}`,
  email: `sam.${suffix}@uat-poly.test`,
  password: `Staffw0rd-${suffix}!`,
};
const student = {
  firstName: 'Pat',
  lastName: `Learner${suffix}`,
  email: `pat.${suffix}@uat-poly.test`,
  password: `Studw0rd-${suffix}!`,
};
const ticket = {
  title: `Transcript missing final-year grades ${suffix}`,
  body: [
    'Module: final-year transcript export.',
    'What happened: I downloaded my transcript on 12 December and the final-year grades are absent. Every earlier semester is present.',
    'What I expected: a complete transcript I can send to an employer.',
    'Who is affected: me, and three coursemates who exported on the same day.',
  ].join('\n'),
  reference: '',
  id: '',
};
const announcementTitle = `Library extended hours ${suffix}`;

test.beforeAll(() => {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
});

test('a new institution can sign up and reach its dashboard', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  // /signup → wizard → /app dashboard (helper asserts the URL).
  institution.code = await signUpInstitution(page, {
    institutionName: institution.name,
    fullName: institution.adminName,
    email: institution.adminEmail,
    password: institution.password,
  });

  // /app — the admin dashboard greets the new admin by name.
  await expect(page.getByText(institution.adminName.split(' ')[0]).first()).toBeVisible();

  await context.storageState({ path: ADMIN_STATE });
  await context.close();
});

test('the admin can create staff and student accounts', async ({ browser }) => {
  const context = await browser.newContext({ storageState: ADMIN_STATE });
  const page = await context.newPage();

  await createPersonViaUsersPage(page, {
    firstName: staff.firstName,
    lastName: staff.lastName,
    email: staff.email,
    role: 'Staff',
    password: staff.password,
  });
  await createPersonViaUsersPage(page, {
    firstName: student.firstName,
    lastName: student.lastName,
    email: student.email,
    role: 'Student',
    password: student.password,
  });

  await context.storageState({ path: ADMIN_STATE });
  await context.close();
});

test('a student can raise a ticket and it gets a public reference', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await signIn(page, {
    email: student.email,
    password: student.password,
    code: institution.code,
  });

  await page.goto('/app/tickets/new');
  await page.getByLabel('Title').fill(ticket.title);
  await page.getByLabel('Description').fill(ticket.body);

  // The category picker is a radiogroup of buttons and the form will not submit
  // without one — assert the refusal, then satisfy it.
  await page.getByRole('button', { name: 'Raise ticket' }).click();
  await expect(page.getByText('Choose the category that fits best.')).toBeVisible();

  await page.getByRole('radio', { name: /Results & Grades/ }).click();
  await page.getByLabel('Priority').selectOption({ label: 'High' });
  await page.getByRole('button', { name: 'Raise ticket' }).click();

  // Creation lands on the ticket detail page, whose URL carries the id.
  // The negative lookahead matters: the form still sits on /app/tickets/new when
  // the click resolves, and "new" matches [a-z0-9]+, so without it this assertion
  // passes immediately and the id becomes the literal string "new" — which then
  // sends every later test to the raise-ticket page instead of the ticket.
  await expect(page).toHaveURL(/\/app\/tickets\/(?!new$)[a-z0-9]+$/i, { timeout: 20_000 });
  ticket.id = page.url().split('/').pop() ?? '';
  expect(ticket.id).not.toBe('new');

  // The reference is asserted from whichever node renders it first — the success
  // toast says "Ticket CD-2026-00001 raised", so match the ref rather than
  // requiring the whole string to be exactly the reference.
  const ref = page.getByText(/CD-\d{4}-\d{5}/).first();
  await expect(ref).toBeVisible();
  const matched = ((await ref.textContent()) ?? '').match(/CD-\d{4}-\d{5}/);
  expect(matched).not.toBeNull();
  ticket.reference = matched![0];

  await context.storageState({ path: STUDENT_STATE });
  await context.close();
});

test('staff reply and resolve the ticket', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await signIn(page, {
    email: staff.email,
    password: staff.password,
    code: institution.code,
  });
  await page.goto(`/app/tickets/${ticket.id}`);
  await expect(page.getByText(ticket.reference).first()).toBeVisible();

  // ReplyComposer renders a real <label for> around the textarea.
  await page.getByLabel('Your reply').fill('Thanks — we are re-issuing the transcript today.');
  await page.getByRole('button', { name: 'Send reply' }).click();
  await expect(page.getByText(/re-issuing the transcript/i).first()).toBeVisible();

  // Triage is a set of native selects, each wrapped in its own <label>. Address
  // them by role + accessible name rather than getByLabel: the label wraps the
  // <select>, so its text content also includes every <option>, and an exact
  // label match can never resolve.
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption({ label: 'Resolved' });
  await expect(page.getByText(/Status Resolved/i).first()).toBeVisible({ timeout: 20_000 });

  await context.storageState({ path: STAFF_STATE });
  await context.close();
});

test('the student who raised it can rate the resolved ticket', async ({ browser }) => {
  const context = await browser.newContext({ storageState: STUDENT_STATE });
  const page = await context.newPage();

  await page.goto(`/app/tickets/${ticket.id}`);

  await page.getByRole('radio', { name: /4 of 5/ }).click();
  await page.getByLabel('Anything we should know? (optional)').fill('Fast once it was picked up.');
  await page.getByRole('button', { name: 'Submit rating' }).click();

  // RatingWidget swaps the form for a confirmation once the rating is stored.
  await expect(page.getByText(/You rated this 4 out of 5/i).first()).toBeVisible({ timeout: 20_000 });

  await context.storageState({ path: STUDENT_STATE });
  await context.close();
});

test('deleting a ticket offers Undo and restores it', async ({ browser }) => {
  const context = await browser.newContext({ storageState: STAFF_STATE });
  const page = await context.newPage();

  await page.goto(`/app/tickets/${ticket.id}`);
  await page.getByRole('button', { name: 'Delete ticket' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(ticket.reference);
  await dialog.getByRole('button', { name: 'Delete ticket' }).click();

  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeVisible({ timeout: 15_000 });
  await undo.click();

  // Deletion navigates back to the queue, so re-open the ticket: the reference
  // is readable again and the audit trail records both halves of the round trip.
  await page.goto(`/app/tickets/${ticket.id}`);
  await expect(page.getByText(ticket.reference).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/deleted this ticket/i).first()).toBeVisible();
  await expect(page.getByText(/restored this ticket after a deletion/i).first()).toBeVisible();

  // Loading the ticket rotated the refresh cookie, and presenting a spent one
  // trips reuse detection — which revokes *every* session for that user. Persist
  // the rotated jar or the next staff test is bounced to /login.
  await context.storageState({ path: STAFF_STATE });
  await context.close();
});

test('an announcement published by staff reaches the student', async ({ browser }) => {
  const staffContext = await browser.newContext({ storageState: STAFF_STATE });
  const staffPage = await staffContext.newPage();

  await staffPage.goto('/app/announcements');
  await staffPage.getByRole('button', { name: 'New announcement' }).first().click();

  const modal = staffPage.getByRole('dialog');
  await expect(modal).toBeVisible();
  await modal.getByLabel('Title').fill(announcementTitle);
  await modal.getByLabel(/Body/).fill(
    [
      '## What is happening',
      'The main library stays open until midnight during exam week, from 5 January.',
      '',
      '## What you need to do',
      'Book a study space if you need one; walk-ins are still welcome before 20:00.',
      '',
      '## Where to get help',
      'Raise a ticket under Library.',
    ].join('\n'),
  );
  await modal.getByRole('button', { name: 'Publish now' }).click();

  await expect(modal).toBeHidden();
  await expect(staffPage.getByText(announcementTitle).first()).toBeVisible({ timeout: 20_000 });
  await staffContext.close();

  // Published-only is enforced by the API, so the student feed is the real check.
  const studentContext = await browser.newContext({ storageState: STUDENT_STATE });
  const studentPage = await studentContext.newPage();
  await studentPage.goto('/app/announcements');
  await expect(studentPage.getByText(announcementTitle).first()).toBeVisible({ timeout: 20_000 });
  await studentContext.close();
});

/**
 * RBAC spec: a student has no business in /app/users and must be refused.
 * Uses the seeded Northfield demo student rather than the UAT institution, so
 * this test still passes if the signup flow above is what broke.
 */
test('a student navigating to /app/users is refused', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await signIn(page, { ...DEMO.student, code: DEMO.code });

  await page.goto('/app/users');
  await expect(
    page.getByRole('heading', { name: 'You do not have access to this page' }),
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await context.close();
});
