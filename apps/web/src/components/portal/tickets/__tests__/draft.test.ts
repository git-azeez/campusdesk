import { describe, expect, it } from 'vitest';
import {
  draftAgeMs,
  isDraftEmpty,
  parseDraft,
  serialiseDraft,
  type TicketDraftInput,
} from '../draft';

const filled: TicketDraftInput = {
  title: 'CS3204 exam query',
  description: 'Question 3 references a removed topic.',
  categoryId: 'cat-1',
  priority: 'HIGH',
  departmentId: 'dep-1',
  tags: ['may-exam'],
};

describe('isDraftEmpty', () => {
  it('is empty when nothing meaningful was typed', () => {
    expect(
      isDraftEmpty({ title: '  ', description: '', categoryId: '', priority: 'MEDIUM', departmentId: '', tags: [] }),
    ).toBe(true);
  });

  it('is not empty once a title exists', () => {
    expect(isDraftEmpty({ ...filled })).toBe(false);
  });

  it('is not empty when only a category was chosen', () => {
    expect(
      isDraftEmpty({ title: '', description: '', categoryId: 'cat-1', priority: 'MEDIUM', departmentId: '', tags: [] }),
    ).toBe(false);
  });
});

describe('serialiseDraft', () => {
  it('returns null for an empty draft so nothing is stored', () => {
    expect(
      serialiseDraft({ title: '', description: '', categoryId: '', priority: 'MEDIUM', departmentId: '', tags: [] }),
    ).toBeNull();
  });

  it('stamps savedAt from the provided clock', () => {
    const now = new Date('2026-05-14T10:00:00.000Z');
    const raw = serialiseDraft(filled, now);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string).savedAt).toBe(now.toISOString());
  });
});

describe('parseDraft', () => {
  it('round-trips a serialised draft', () => {
    const raw = serialiseDraft(filled, new Date('2026-05-14T10:00:00.000Z'));
    const parsed = parseDraft(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.title).toBe(filled.title);
    expect(parsed?.tags).toEqual(filled.tags);
    expect(parsed?.priority).toBe('HIGH');
  });

  it('returns null for null/empty input', () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft('')).toBeNull();
    expect(parseDraft(undefined)).toBeNull();
  });

  it('returns null for corrupt JSON instead of throwing', () => {
    expect(parseDraft('{not json')).toBeNull();
  });

  it('returns null for a non-object payload', () => {
    expect(parseDraft('42')).toBeNull();
    expect(parseDraft('"a string"')).toBeNull();
  });

  it('coerces a partial/legacy payload with sensible defaults', () => {
    const parsed = parseDraft(JSON.stringify({ title: 'Fees query', tags: 'not-an-array' }));
    expect(parsed).not.toBeNull();
    expect(parsed?.title).toBe('Fees query');
    expect(parsed?.priority).toBe('MEDIUM');
    expect(parsed?.tags).toEqual([]); // bad tags caught → []
  });

  it('returns null when the parsed draft is effectively empty', () => {
    expect(parseDraft(JSON.stringify({ title: '', description: '', categoryId: '', tags: [] }))).toBeNull();
  });
});

describe('draftAgeMs', () => {
  const now = new Date('2026-05-14T12:00:00.000Z').getTime();

  it('measures elapsed time', () => {
    expect(draftAgeMs('2026-05-14T11:00:00.000Z', now)).toBe(3_600_000);
  });

  it('clamps a future timestamp to zero', () => {
    expect(draftAgeMs('2026-05-14T13:00:00.000Z', now)).toBe(0);
  });

  it('treats an invalid date as zero', () => {
    expect(draftAgeMs('nope', now)).toBe(0);
  });
});
