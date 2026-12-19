import { TicketStatus } from '@prisma/client';

/** Human ticket reference: CD-<year>-<5-digit seq>. */
export function formatTicketRef(year: number, seq: number): string {
  return `CD-${year}-${String(seq).padStart(5, '0')}`;
}

/** dueAt = createdAt + category.defaultSlaHours. */
export function computeDueAt(createdAt: Date, slaHours: number): Date {
  return new Date(createdAt.getTime() + slaHours * 60 * 60 * 1000);
}

export const TERMINAL_STATUSES: TicketStatus[] = [
  TicketStatus.RESOLVED,
  TicketStatus.CLOSED,
];

/** Allowed edges of the ticket state machine (contract section 4). */
export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
  IN_PROGRESS: [
    TicketStatus.OPEN,
    TicketStatus.PENDING_STUDENT,
    TicketStatus.RESOLVED,
  ],
  PENDING_STUDENT: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
  RESOLVED: [TicketStatus.CLOSED, TicketStatus.OPEN], // OPEN = student reopen
  CLOSED: [], // terminal
};

export function isAllowedTransition(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** A student may reopen within 7 days of resolution. */
export function canReopen(resolvedAt: Date | null, now: Date): boolean {
  if (!resolvedAt) return false;
  const days = (now.getTime() - resolvedAt.getTime()) / (24 * 60 * 60 * 1000);
  return days >= 0 && days <= 7;
}

export interface TrendTicket {
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface TrendPoint {
  date: string; // YYYY-MM-DD
  created: number;
  resolved: number;
}

export function toDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Builds the last `days` days of trend data (including today) with zero-fill
 * for days without activity.
 */
export function buildTrend(
  tickets: TrendTicket[],
  today: Date,
  days = 14,
): TrendPoint[] {
  const points: TrendPoint[] = [];
  const index = new Map<string, TrendPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime());
    d.setUTCDate(d.getUTCDate() - i);
    const point: TrendPoint = { date: toDayKey(d), created: 0, resolved: 0 };
    points.push(point);
    index.set(point.date, point);
  }
  for (const t of tickets) {
    const createdPoint = index.get(toDayKey(t.createdAt));
    if (createdPoint) createdPoint.created += 1;
    if (t.resolvedAt) {
      const resolvedPoint = index.get(toDayKey(t.resolvedAt));
      if (resolvedPoint) resolvedPoint.resolved += 1;
    }
  }
  return points;
}

/** Average hours between two timestamps, rounded to 2 decimals. */
export function avgHours(pairs: Array<[Date, Date]>): number {
  if (pairs.length === 0) return 0;
  const total = pairs.reduce(
    (sum, [start, end]) => sum + (end.getTime() - start.getTime()),
    0,
  );
  return Math.round((total / pairs.length / 3_600_000) * 100) / 100;
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round((sum / values.length) * 100) / 100;
}
