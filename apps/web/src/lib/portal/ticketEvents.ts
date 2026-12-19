/**
 * Ticket event → human sentence.
 *
 * The API writes a `TicketEvent` for every state change (CONTRACT §4) with a
 * free-form `type` string. This module is the one place that knows how to read
 * those, so the timeline in the drawer and the one on the full-page ticket view
 * always agree — and it is pure, so it can be unit-tested without React.
 */
import type { TicketEvent } from '@/lib/api/types';
import { PRIORITY_LABEL, STATUS_LABEL, fullName } from '@/lib/format';
import type { TicketPriority, TicketStatus } from '@/lib/api/types';

export type EventKind =
  | 'created'
  | 'status'
  | 'priority'
  | 'assigned'
  | 'unassigned'
  | 'comment'
  | 'rating'
  | 'attachment'
  | 'restored'
  | 'deleted'
  | 'sla'
  | 'other';

const KIND_BY_TYPE: Record<string, EventKind> = {
  CREATED: 'created',
  STATUS_CHANGED: 'status',
  PRIORITY_CHANGED: 'priority',
  ASSIGNED: 'assigned',
  UNASSIGNED: 'unassigned',
  REASSIGNED: 'assigned',
  COMMENTED: 'comment',
  RATED: 'rating',
  ATTACHMENT_ADDED: 'attachment',
  ATTACHED: 'attachment',
  RESTORED: 'restored',
  DELETED: 'deleted',
  SLA_BREACHED: 'sla',
};

export function classifyEvent(type: string | null | undefined): EventKind {
  if (!type) return 'other';
  const direct = KIND_BY_TYPE[type.toUpperCase()];
  if (direct) return direct;
  if (/SLA/.test(type)) return 'sla';
  if (/ASSIGN/.test(type)) return 'assigned';
  if (/STATUS|REOPEN|RESOLV|CLOS/.test(type)) return 'status';
  if (/PRIORIT/.test(type)) return 'priority';
  if (/COMMENT|REPLY|NOTE/.test(type)) return 'comment';
  if (/RAT/.test(type)) return 'rating';
  if (/ATTACH|FILE|UPLOAD/.test(type)) return 'attachment';
  if (/RESTOR|UND/.test(type)) return 'restored';
  if (/DELET|REMOV/.test(type)) return 'deleted';
  if (/CREAT/.test(type)) return 'created';
  return 'other';
}

function statusLabel(value?: string | null): string {
  if (!value) return '—';
  return STATUS_LABEL[value as TicketStatus] ?? value.replace(/_/g, ' ').toLowerCase();
}

function priorityLabel(value?: string | null): string {
  if (!value) return '—';
  return PRIORITY_LABEL[value as TicketPriority] ?? value.toLowerCase();
}

function actorName(event: TicketEvent): string {
  return event.actor ? fullName(event.actor) : 'The system';
}

/** A single-line, past-tense description suitable for a timeline entry. */
export function describeEvent(event: TicketEvent): string {
  const who = actorName(event);
  switch (classifyEvent(event.type)) {
    case 'created':
      return `${who} raised this ticket.`;
    case 'status':
      if (event.fromValue && event.toValue) {
        return `${who} moved the ticket from ${statusLabel(event.fromValue)} to ${statusLabel(event.toValue)}.`;
      }
      return `${who} set the status to ${statusLabel(event.toValue)}.`;
    case 'priority':
      if (event.fromValue && event.toValue) {
        return `${who} changed priority from ${priorityLabel(event.fromValue)} to ${priorityLabel(event.toValue)}.`;
      }
      return `${who} set priority to ${priorityLabel(event.toValue)}.`;
    case 'assigned':
      if (!event.toValue) return `${who} removed the assignee.`;
      return `${who} assigned this to ${metaName(event) ?? event.toValue}.`;
    case 'unassigned':
      return `${who} returned this ticket to the unassigned queue.`;
    case 'comment':
      return `${who} added a ${event.meta?.isInternal ? 'private note' : 'reply'}.`;
    case 'rating':
      return `${who} rated this ticket ${event.toValue ?? '—'} out of 5.`;
    case 'attachment':
      return `${who} attached ${metaName(event) ?? 'a file'}.`;
    case 'restored':
      return `${who} restored this ticket after a deletion.`;
    case 'deleted':
      return `${who} deleted this ticket.`;
    case 'sla':
      return 'The response target was missed — this ticket is flagged as an SLA breach.';
    default:
      return `${who}: ${(event.type ?? 'update').replace(/_/g, ' ').toLowerCase()}.`;
  }
}

function metaName(event: TicketEvent): string | null {
  const meta = event.meta as Record<string, unknown> | undefined;
  if (!meta) return null;
  for (const key of ['name', 'fullName', 'filename', 'assigneeName', 'label']) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}
