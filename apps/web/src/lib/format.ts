/**
 * Shared display helpers. Import from here rather than re-implementing
 * date/label formatting inside a page — the portal and the marketing site must
 * agree on what "URGENT" or "3h ago" looks like.
 */
import type { TicketPriority, TicketStatus, Role } from '@/lib/api/types';

// ---------------------------------------------------------------- time ------

const RTF = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(input: string | number | Date | null | undefined): string {
  if (!input) return '—';
  const then = new Date(input).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = then - Date.now();
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000_000],
    ['month', 2_592_000_000],
    ['week', 604_800_000],
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return RTF.format(Math.round(diff / ms), unit);
  }
  return 'just now';
}

export function formatDate(input: string | number | Date | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!input) return '—';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', opts ?? { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(input: string | number | Date | null | undefined): string {
  return formatDate(input, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** "3d left" / "2h overdue" — used on ticket due dates. */
export function dueLabel(dueAt: string | null | undefined): { text: string; overdue: boolean } {
  if (!dueAt) return { text: 'No SLA', overdue: false };
  const ms = new Date(dueAt).getTime() - Date.now();
  const overdue = ms < 0;
  const abs = Math.abs(ms);
  const mins = Math.round(abs / 60_000);
  if (mins < 60) return { text: overdue ? `${mins}m overdue` : `${mins}m left`, overdue };
  const hours = Math.round(mins / 60);
  if (hours < 48) return { text: overdue ? `${hours}h overdue` : `${hours}h left`, overdue };
  const days = Math.round(hours / 24);
  return { text: overdue ? `${days}d overdue` : `${days}d left`, overdue };
}

export function formatDuration(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || Number.isNaN(hours)) return '—';
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  if (hours < 48) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

// ------------------------------------------------------------- identity -----

export function initials(firstName?: string | null, lastName?: string | null, fallback = '?'): string {
  const a = (firstName ?? '').trim()[0] ?? '';
  const b = (lastName ?? '').trim()[0] ?? '';
  return (a + b).toUpperCase() || fallback;
}

export function fullName(u?: { firstName?: string | null; lastName?: string | null; fullName?: string | null } | null): string {
  if (!u) return 'Unknown';
  if (u.fullName) return u.fullName;
  return [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Unknown';
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

// --------------------------------------------------------------- labels -----

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  PENDING_STUDENT: 'Waiting on student',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Student',
  STAFF: 'Staff',
  ADMIN: 'Administrator',
  SUPER_ADMIN: 'Platform owner',
};

/** Tailwind classes per status — badge.tsx reads these. */
export const STATUS_TONE: Record<TicketStatus, string> = {
  OPEN: 'bg-info-soft text-info border-info/25',
  IN_PROGRESS: 'bg-violet-soft text-violet border-violet/25',
  PENDING_STUDENT: 'bg-warn-soft text-[#92600A] border-warn/30',
  RESOLVED: 'bg-success-soft text-accent-700 border-accent/25',
  CLOSED: 'bg-slate-soft text-slate border-slate/25',
};

export const PRIORITY_TONE: Record<TicketPriority, string> = {
  LOW: 'bg-slate-soft text-slate border-slate/25',
  MEDIUM: 'bg-brand-50 text-brand-700 border-brand-200',
  HIGH: 'bg-warn-soft text-[#92600A] border-warn/30',
  URGENT: 'bg-danger-soft text-danger border-danger/25',
};

export const STATUS_ORDER: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'PENDING_STUDENT', 'RESOLVED', 'CLOSED'];
export const PRIORITY_ORDER: TicketPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

// -------------------------------------------------------------- strings -----

export function truncate(text: string, max = 90): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value.trim());
}

export function pluralise(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
