/**
 * Ticket state machine (CONTRACT §4) as pure functions.
 *
 * Keeping this out of the components means the drawer, the full-page ticket view
 * and the bulk-action bar can never disagree about which transitions are legal,
 * and it is unit-testable without React.
 *
 *   OPEN ──assign/ack──▶ IN_PROGRESS ──need info──▶ PENDING_STUDENT
 *     │                       │                          │
 *     │                       └──────resolve─────▶ RESOLVED ◀─┘
 *     └──────────────resolve──────────────────────┘
 *   RESOLVED ──reopen (student, within 7 days)──▶ OPEN
 *   RESOLVED ──7 days or explicit close──▶ CLOSED (terminal)
 */
import type { Ticket, TicketStatus, User } from '@/lib/api/types';
import { STATUS_LABEL } from '@/lib/format';

/** A student may reopen a resolved ticket for this long. */
export const REOPEN_WINDOW_DAYS = 7;

/** What a member of the service desk may move a ticket to. */
const STAFF_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['IN_PROGRESS', 'RESOLVED'],
  IN_PROGRESS: ['PENDING_STUDENT', 'RESOLVED'],
  PENDING_STUDENT: ['IN_PROGRESS', 'RESOLVED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
};

/** What the student who raised the ticket may do. */
const STUDENT_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: [],
  IN_PROGRESS: [],
  PENDING_STUDENT: ['OPEN'],
  RESOLVED: ['OPEN', 'CLOSED'],
  CLOSED: [],
};

export function isDeskUser(user: Pick<User, 'role'> | null | undefined): boolean {
  return Boolean(user && user.role !== 'STUDENT');
}

export function isTerminal(status: TicketStatus): boolean {
  return status === 'CLOSED';
}

/**
 * True while the ticket is inside the 7-day reopen window. Only meaningful for
 * RESOLVED/CLOSED tickets; anything else returns false.
 */
export function withinReopenWindow(ticket: Pick<Ticket, 'status' | 'resolvedAt' | 'closedAt'>, now = Date.now()): boolean {
  if (ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED') return false;
  const anchor = ticket.closedAt ?? ticket.resolvedAt;
  if (!anchor) return true; // Resolved but never stamped — stay permissive.
  const elapsed = now - new Date(anchor).getTime();
  if (Number.isNaN(elapsed)) return false;
  return elapsed <= REOPEN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Every status the viewer may move this ticket to, in the order they should
 * appear in the picker. Reopen is only offered inside the 7-day window.
 */
export function nextStatuses(ticket: Pick<Ticket, 'status' | 'resolvedAt' | 'closedAt'>, viewer: Pick<User, 'role'> | null | undefined): TicketStatus[] {
  const desk = isDeskUser(viewer);
  const allowed = desk ? STAFF_TRANSITIONS[ticket.status] : STUDENT_TRANSITIONS[ticket.status];

  if (!desk) {
    // Students may only reopen while the window is open, and only if they are
    // the requester — the caller passes the ticket they own.
    if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') {
      return withinReopenWindow(ticket) ? allowed.filter((s) => s === 'OPEN') : [];
    }
    return allowed;
  }

  // Staff may reopen a resolved ticket back into the queue at any time.
  if (ticket.status === 'RESOLVED' && !allowed.includes('OPEN')) return ['OPEN', ...allowed];
  return allowed;
}

export function canTransition(
  ticket: Pick<Ticket, 'status' | 'resolvedAt' | 'closedAt'>,
  to: TicketStatus,
  viewer: Pick<User, 'role'> | null | undefined,
): boolean {
  return nextStatuses(ticket, viewer).includes(to);
}

/** Human explanation shown when a status is not reachable. */
export function blockedReason(ticket: Pick<Ticket, 'status' | 'resolvedAt' | 'closedAt'>, viewer: Pick<User, 'role'> | null | undefined): string | null {
  if (isTerminal(ticket.status)) {
    return 'Closed tickets are terminal. Raise a new ticket and reference this one instead.';
  }
  if ((ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') && !withinReopenWindow(ticket)) {
    return `This ticket was resolved more than ${REOPEN_WINDOW_DAYS} days ago, so it can no longer be reopened.`;
  }
  if (!isDeskUser(viewer) && nextStatuses(ticket, viewer).length === 0) {
    return `Only the service desk can move a ticket out of ${STATUS_LABEL[ticket.status].toLowerCase()}.`;
  }
  return null;
}

/** Assigning an OPEN ticket is how a member of staff acknowledges it. */
export function acknowledgeStatus(ticket: Pick<Ticket, 'status'>): TicketStatus | null {
  return ticket.status === 'OPEN' ? 'IN_PROGRESS' : null;
}
