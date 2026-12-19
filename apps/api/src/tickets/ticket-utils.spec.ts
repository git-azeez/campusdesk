import { TicketStatus } from '@prisma/client';
import {
  avgHours,
  average,
  buildTrend,
  canReopen,
  computeDueAt,
  formatTicketRef,
  isAllowedTransition,
  toDayKey,
} from './ticket-utils';

describe('formatTicketRef', () => {
  it('pads the sequence to 5 digits', () => {
    expect(formatTicketRef(2026, 1)).toBe('CD-2026-00001');
    expect(formatTicketRef(2026, 42)).toBe('CD-2026-00042');
    expect(formatTicketRef(2026, 99999)).toBe('CD-2026-99999');
  });

  it('does not truncate longer sequences', () => {
    expect(formatTicketRef(2027, 100000)).toBe('CD-2027-100000');
  });
});

describe('computeDueAt (SLA maths)', () => {
  it('adds defaultSlaHours to createdAt', () => {
    const createdAt = new Date('2026-12-01T10:00:00.000Z');
    expect(computeDueAt(createdAt, 48)).toEqual(
      new Date('2026-12-03T10:00:00.000Z'),
    );
    expect(computeDueAt(createdAt, 12)).toEqual(
      new Date('2026-12-01T22:00:00.000Z'),
    );
    expect(computeDueAt(createdAt, 0.5)).toEqual(
      new Date('2026-12-01T10:30:00.000Z'),
    );
  });
});

describe('ticket state machine', () => {
  it('allows the contract transitions', () => {
    expect(
      isAllowedTransition(TicketStatus.OPEN, TicketStatus.IN_PROGRESS),
    ).toBe(true);
    expect(isAllowedTransition(TicketStatus.OPEN, TicketStatus.RESOLVED)).toBe(
      true,
    );
    expect(
      isAllowedTransition(
        TicketStatus.IN_PROGRESS,
        TicketStatus.PENDING_STUDENT,
      ),
    ).toBe(true);
    expect(
      isAllowedTransition(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED),
    ).toBe(true);
    expect(
      isAllowedTransition(TicketStatus.PENDING_STUDENT, TicketStatus.RESOLVED),
    ).toBe(true);
    expect(
      isAllowedTransition(TicketStatus.RESOLVED, TicketStatus.CLOSED),
    ).toBe(true);
    expect(isAllowedTransition(TicketStatus.RESOLVED, TicketStatus.OPEN)).toBe(
      true,
    );
  });

  it('rejects illegal transitions', () => {
    expect(isAllowedTransition(TicketStatus.OPEN, TicketStatus.CLOSED)).toBe(
      false,
    );
    expect(isAllowedTransition(TicketStatus.CLOSED, TicketStatus.OPEN)).toBe(
      false,
    );
    expect(
      isAllowedTransition(TicketStatus.PENDING_STUDENT, TicketStatus.OPEN),
    ).toBe(false);
  });
});

describe('canReopen', () => {
  const now = new Date('2026-12-15T12:00:00.000Z');

  it('allows reopen within 7 days of resolution', () => {
    expect(canReopen(new Date('2026-12-10T12:00:00.000Z'), now)).toBe(true);
    expect(canReopen(new Date('2026-12-08T12:00:00.000Z'), now)).toBe(true);
  });

  it('rejects reopen after 7 days or without resolvedAt', () => {
    expect(canReopen(new Date('2026-12-07T12:00:00.000Z'), now)).toBe(false);
    expect(canReopen(null, now)).toBe(false);
  });
});

describe('buildTrend (metrics zero-fill)', () => {
  const today = new Date('2026-12-14T09:30:00.000Z');

  it('returns exactly 14 consecutive day points ending today', () => {
    const trend = buildTrend([], today, 14);
    expect(trend).toHaveLength(14);
    expect(trend[0].date).toBe('2026-12-01');
    expect(trend[13].date).toBe('2026-12-14');
    expect(trend.every((p) => p.created === 0 && p.resolved === 0)).toBe(true);
  });

  it('zero-fills days without activity and counts the active ones', () => {
    const trend = buildTrend(
      [
        { createdAt: new Date('2026-12-14T08:00:00.000Z'), resolvedAt: null },
        {
          createdAt: new Date('2026-12-14T09:00:00.000Z'),
          resolvedAt: new Date('2026-12-14T10:00:00.000Z'),
        },
        {
          createdAt: new Date('2026-12-05T08:00:00.000Z'),
          resolvedAt: new Date('2026-12-09T08:00:00.000Z'),
        },
        { createdAt: new Date('2026-11-01T08:00:00.000Z'), resolvedAt: null }, // outside window
      ],
      today,
      14,
    );
    expect(trend).toHaveLength(14);
    const byDate = new Map(trend.map((p) => [p.date, p]));
    expect(byDate.get('2026-12-14')).toEqual({
      date: '2026-12-14',
      created: 2,
      resolved: 1,
    });
    expect(byDate.get('2026-12-05')).toEqual({
      date: '2026-12-05',
      created: 1,
      resolved: 0,
    });
    expect(byDate.get('2026-12-09')).toEqual({
      date: '2026-12-09',
      created: 0,
      resolved: 1,
    });
    // empty days stay present with zeros
    expect(byDate.get('2026-12-06')).toEqual({
      date: '2026-12-06',
      created: 0,
      resolved: 0,
    });
    expect(byDate.get('2026-11-01')).toBeUndefined();
  });

  it('handles month boundaries', () => {
    const trend = buildTrend([], new Date('2026-01-05T00:00:00.000Z'), 14);
    expect(trend[0].date).toBe('2025-12-23');
    expect(trend[13].date).toBe('2026-01-05');
  });
});

describe('averages', () => {
  it('avgHours returns mean hours rounded to 2 decimals, 0 when empty', () => {
    expect(avgHours([])).toBe(0);
    expect(
      avgHours([
        [new Date('2026-12-01T00:00:00Z'), new Date('2026-12-02T00:00:00Z')], // 24h
        [new Date('2026-12-01T00:00:00Z'), new Date('2026-12-01T12:00:00Z')], // 12h
      ]),
    ).toBe(18);
  });

  it('average returns 0 for empty input', () => {
    expect(average([])).toBe(0);
    expect(average([5, 4])).toBe(4.5);
  });
});

describe('toDayKey', () => {
  it('formats a UTC day key', () => {
    expect(toDayKey(new Date('2026-12-14T23:59:59.999Z'))).toBe('2026-12-14');
  });
});
