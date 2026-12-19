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
 * CampusDesk UAT — full product loop.
 *
 * signup → dashboard → create ticket → staff comment → resolve → student rates
 * → delete + Undo → publish announcement → student sees it.
 *
 * IMPORTANT: this suite was authored but never executed. The signup, login and
 * /app/users steps use selectors read directly from real markup. The ticket and
 * announcement screens are built concurrently by other agents, so their
 * selectors are tolerant regexes marked with a comment wherever they are
 * guesses; expect to tighten them once those screens stabilise.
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
  subject: `Transcript missing final-year grades ${suffix}`,
  reference: '',
};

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

  // /app/users — the people directory (this workstream; exact selectors).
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

test('staff can raise a ticket and it gets a public reference', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  // /login — staff signs into the freshly created institution.
  await signIn(page, { email: staff.email, password: staff.password, code: institution.code });

  // /app/tickets — other agents own this screen; tolerant selectors follow.
  await page.getByRole('link', { name: /tickets/i }).first().click();
  await page.getByRole('button', { name: /new ticket|raise a ticket|create ticket/i }).first().click();

  // New-ticket form — subject, category, priority, description (guessed labels).
  await page.getByLabel(/subject|summary|title/i).first().fill(ticket.subject);
  await page.getByLabel(/category/i).first().selectOption({ index: 1 });
  // Guessed: native select with an option labelled "High".
  await page.getByLabel(/priority/i).first().selectOption({ label: 'High' });
  const description = page.getByLabel(/description|details|what happened/i).first();
  if (await description.count()) {
    await description.fill('The final-year grades are absent from the downloaded transcript.');
  }
  await page.getByRole('button', { name: /submit|create ticket|raise ticket|send/i }).first().click();

  // Ticket detail — reference matches the CD-YYYY-NNNNN contract format.
  await expect(page.getByText(/CD-\d{4}-\d{5}/).first()).toBeVisible({ timeout: 20_000 });
  ticket.reference = ((await page.getByText(/CD-\d{4}-\d{5}/).first().textContent()) ?? '').trim();

  // Staff comments on the open ticket (ReplyComposer.tsx: label "Reply",
  // submit button "Send reply").
  await page.getByLabel('Reply', { exact: false }).first().fill(
    'Thanks — we are re-issuing the transcript today.',
  );
  await page.getByRole('button', { name: 'Send reply' }).click();
  await expect(page.getByText(/re-issuing the transcript/i).first()).toBeVisible();

  // Resolve the ticket (guessed control name — sibling screen).
  await page.getByRole('button', { name: /resolve|mark resolved|mark as resolved/i }).first().click();
  await expect(page.getByText(/resolved/i).first()).toBeVisible();

  await context.storageState({ path: STAFF_STATE });
  await context.close();
});

test('the student can rate the resolved ticket', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  // /login — student signs in with the temporary password.
  await signIn(page, { email: student.email, password: student.password, code: institution.code });

  // /app/tickets → open the ticket created above (tolerant: sibling screen).
  await page.getByRole('link', { name: /tickets/i }).first().click();
  await page.getByRole('link', { name: new RegExp(ticket.subject.slice(0, 24), 'i') }).first().click();

  // RatingWidget.tsx — radiogroup "How well did we handle this ticket?",
  // radio "4 of 5 — …", button "Submit rating" (exact, read from source).
  await page.getByRole('radio', { name: /4 of 5/ }).click();
  await page.getByLabel('Anything we should know? (optional)').fill('Fast once it was picked up.');
  await page.getByRole('button', { name: 'Submit rating' }).click();
  await expect(page.getByText(/thank|rated|rating recorded/i).first()).toBeVisible();

  await context.storageState({ path: STUDENT_STATE });
  await context.close();
});

test('deleting a ticket offers Undo and restores it', async ({ browser }) => {
  const context = await browser.newContext({ storageState: STAFF_STATE });
  const page = await context.newPage();

  // /app/tickets — reopen the rated ticket detail (tolerant: sibling screen).
  await page.goto('/app/tickets');
  await page.getByRole('link', { name: new RegExp(ticket.subject.slice(0, 24), 'i') }).first().click();

  // Delete → ConfirmDialog → toastUndo (toast.tsx action label is "Undo").
  await page.getByRole('button', { name: /delete/i }).first().click();
  await page.getByRole('button', { name: /^delete/i }).last().click();
  const undoToast = page.getByRole('button', { name: 'Undo' });
  await expect(undoToast).toBeVisible();
  await undoToast.click();

  // The ticket is readable again at the same reference.
  await expect(page.getByText(ticket.reference).first()).toBeVisible({ timeout: 20_000 });
  await context.close();
});

test('an announcement published by staff reaches the student', async ({ browser }) => {
  const announcementTitle = `Library extended hours ${suffix}`;

  // Staff publishes (announcements screen owned by another agent — tolerant).
  const staffContext = await browser.newContext({ storageState: STAFF_STATE });
  const staffPage = await staffContext.newPage();
  await staffPage.goto('/app/announcements');
  await staffPage.getByRole('button', { name: /new announcement|publish|create announcement/i }).first().click();
  await staffPage.getByLabel(/title|headline/i).first().fill(announcementTitle);
  const body = staffPage.getByLabel(/body|message|content/i).first();
  if (await body.count()) {
    await body.fill('The main library stays open until midnight during exam week.');
  }
  await staffPage.getByRole('button', { name: /publish|save|post/i }).first().click();
  await expect(staffPage.getByText(announcementTitle).first()).toBeVisible();
  await staffContext.close();

  // Student sees it on their own announcements feed.
  const studentContext = await browser.newContext({ storageState: STUDENT_STATE });
  const studentPage = await studentContext.newPage();
  await studentPage.goto('/app/announcements');
  await expect(studentPage.getByText(announcementTitle).first()).toBeVisible();
  await studentContext.close();
});

/**
 * RBAC spec: a student has no business in /app/users and must be refused.
 * The refusal EmptyState ("You do not have access to this page") comes from
 * RoleGate.tsx / PortalShell.tsx — owned by this workstream.
 */
test('a student navigating to /app/users is refused', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  // /login — the seeded northfield demo student.
  await signIn(page, { ...DEMO.student, code: DEMO.code });

  // /app/users — the student types the URL directly; the gate refuses.
  await page.goto('/app/users');
  await expect(page.getByRole('heading', { name: 'You do not have access to this page' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await context.close();
});
