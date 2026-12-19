import { describe, it, expect } from 'vitest';
import { slugify, isEmail, timeAgo } from '@/lib/format';

describe('test harness', () => {
  it('resolves the @ alias and runs assertions', () => {
    expect(slugify('Results & Grades')).toBe('results-grades');
    expect(isEmail('a@b.eu')).toBe(true);
    expect(isEmail('nope')).toBe(false);
    expect(timeAgo(Date.now() - 3_600_000)).toContain('hour');
  });
});
