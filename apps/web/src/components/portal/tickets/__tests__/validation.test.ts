import { describe, expect, it } from 'vitest';
import {
  DESCRIPTION_MAX,
  TITLE_MAX,
} from '../draft';
import {
  issuesToFieldErrors,
  newTicketSchema,
  parseTagInput,
  qualityChecks,
} from '../validation';

describe('newTicketSchema', () => {
  const valid = {
    title: 'CS3204 final exam question references removed topic',
    description: 'Question 3 asks about §7.4 which was removed in the v3 syllabus revision.',
    categoryId: 'cat-1',
    priority: 'HIGH' as const,
    tags: ['may-exam'],
  };

  it('accepts a well-formed ticket', () => {
    expect(newTicketSchema.safeParse(valid).success).toBe(true);
  });

  it('trims surrounding whitespace before validating length', () => {
    const result = newTicketSchema.safeParse({ ...valid, title: `   ${valid.title}   ` });
    expect(result.success).toBe(true);
  });

  it('rejects a too-short title', () => {
    const result = newTicketSchema.safeParse({ ...valid, title: 'Exam' });
    expect(result.success).toBe(false);
  });

  it('rejects a too-long title', () => {
    const result = newTicketSchema.safeParse({ ...valid, title: 'x'.repeat(TITLE_MAX + 1) });
    expect(result.success).toBe(false);
  });

  it('rejects a too-short description', () => {
    const result = newTicketSchema.safeParse({ ...valid, description: 'too short' });
    expect(result.success).toBe(false);
  });

  it('rejects a too-long description', () => {
    const result = newTicketSchema.safeParse({ ...valid, description: 'x'.repeat(DESCRIPTION_MAX + 1) });
    expect(result.success).toBe(false);
  });

  it('requires a category', () => {
    expect(newTicketSchema.safeParse({ ...valid, categoryId: '' }).success).toBe(false);
  });

  it('rejects an unknown priority', () => {
    expect(newTicketSchema.safeParse({ ...valid, priority: 'WHENEVER' }).success).toBe(false);
  });

  it('rejects more than eight tags', () => {
    const result = newTicketSchema.safeParse({ ...valid, tags: Array.from({ length: 9 }, (_, i) => `t${i}`) });
    expect(result.success).toBe(false);
  });
});

describe('issuesToFieldErrors', () => {
  it('collapses issues to one message per top-level field', () => {
    const result = newTicketSchema.safeParse({ title: 'x', description: 'y', categoryId: '', priority: 'NOPE', tags: [] });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = issuesToFieldErrors(result.error);
    expect(errors.title).toBeTruthy();
    expect(errors.description).toBeTruthy();
    expect(errors.categoryId).toBeTruthy();
    expect(errors.priority).toBeTruthy();
  });
});

describe('qualityChecks', () => {
  const good = {
    title: 'CS3204 final exam, 14 May: Question 3 references removed topic',
    description: 'I expected the paper to draw only from the v3 syllabus, but Question 3 cites §7.4 which was removed.',
  };

  it('passes every signal for a specific, dated, evidence-backed ticket', () => {
    const checks = qualityChecks(good.title, good.description, true);
    expect(checks.every((check) => check.passed)).toBe(true);
    expect(checks.find((c) => c.id === 'reference')?.passed).toBe(true);
    expect(checks.find((c) => c.id === 'date')?.passed).toBe(true);
    expect(checks.find((c) => c.id === 'expectation')?.passed).toBe(true);
    expect(checks.find((c) => c.id === 'attachment')?.passed).toBe(true);
  });

  it('fails the signals for a vague ticket with no attachment', () => {
    const checks = qualityChecks('Exam problem', 'There was a mistake and it is not fair.', false);
    expect(checks.find((c) => c.id === 'reference')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'date')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'attachment')?.passed).toBe(false);
  });

  it('detects a module reference code', () => {
    expect(qualityChecks('CS3204 issue', '', false).find((c) => c.id === 'reference')?.passed).toBe(true);
  });

  it('detects an ISO date and a written date', () => {
    expect(qualityChecks('', 'Due 2026-05-14', false).find((c) => c.id === 'date')?.passed).toBe(true);
    expect(qualityChecks('', 'The 14 May sitting', false).find((c) => c.id === 'date')?.passed).toBe(true);
  });
});

describe('parseTagInput', () => {
  it('splits on commas, lowercases and hyphenates', () => {
    expect(parseTagInput('May Exam, syllabus')).toEqual(['may-exam', 'syllabus']);
  });

  it('splits on semicolons too', () => {
    expect(parseTagInput('fees; hostel')).toEqual(['fees', 'hostel']);
  });

  it('deduplicates against existing tags', () => {
    expect(parseTagInput('fees', ['fees', 'hostel'])).toEqual(['fees', 'hostel']);
  });

  it('caps at eight tags', () => {
    const result = parseTagInput('a,b,c,d,e,f,g,h,i,j', []);
    expect(result.length).toBe(8);
  });

  it('ignores empty fragments', () => {
    expect(parseTagInput(',,,')).toEqual([]);
  });
});
