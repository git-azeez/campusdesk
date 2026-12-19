import { describe, it, expect } from 'vitest';
import {
  ANNUAL_BILLED_MONTHS,
  PLANS,
  COMPARISON,
  ALWAYS_INCLUDED,
  annualEffectiveMonthly,
  annualTotal,
  formatEur,
} from '@/content/pricing';

describe('annual billing maths (2 months free)', () => {
  it('bills exactly ten months per year', () => {
    expect(ANNUAL_BILLED_MONTHS).toBe(10);
    expect(annualTotal(199)).toBe(1990);
    expect(annualTotal(449)).toBe(4490);
    expect(annualTotal(899)).toBe(8990);
  });

  it('computes the effective monthly price shown on the toggle', () => {
    // 449 * 10 / 12 = 374.16… → 374
    expect(annualEffectiveMonthly(449)).toBe(374);
    expect(annualEffectiveMonthly(199)).toBe(166); // 165.83…
    expect(annualEffectiveMonthly(899)).toBe(749); // 749.16…
    expect(annualEffectiveMonthly(0)).toBe(0);
    expect(annualEffectiveMonthly(12)).toBe(10);
  });

  it('always yields an annual effective price below the monthly price', () => {
    for (const plan of PLANS) {
      expect(annualEffectiveMonthly(plan.monthlyEur)).toBeLessThan(plan.monthlyEur);
      expect(annualTotal(plan.monthlyEur)).toBe(plan.monthlyEur * 2 * 5);
    }
  });
});

describe('formatEur', () => {
  it('renders whole euros with the € symbol', () => {
    const out = formatEur(449);
    expect(out).toContain('449');
    expect(out).toContain('€');
  });
});

describe('pricing content invariants', () => {
  it('has three distinct tiers ordered by price', () => {
    expect(PLANS).toHaveLength(3);
    expect(new Set(PLANS.map((p) => p.id)).size).toBe(3);
    const prices = PLANS.map((p) => p.monthlyEur);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('marks exactly one plan as featured', () => {
    expect(PLANS.filter((p) => p.featured)).toHaveLength(1);
  });

  it('every comparison row covers all three tiers', () => {
    for (const section of COMPARISON) {
      expect(section.rows.length).toBeGreaterThan(0);
      for (const row of section.rows) {
        for (const tier of ['essential', 'institution', 'group'] as const) {
          expect(row[tier]).toBeDefined();
        }
      }
    }
    const labels = COMPARISON.flatMap((s) => s.rows.map((r) => r.label));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('always-included list is non-trivial and unique', () => {
    expect(ALWAYS_INCLUDED.length).toBeGreaterThanOrEqual(6);
    expect(new Set(ALWAYS_INCLUDED).size).toBe(ALWAYS_INCLUDED.length);
  });
});
