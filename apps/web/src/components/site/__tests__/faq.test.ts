import { describe, it, expect } from 'vitest';
import { toggleId } from '@/components/site/Faq';
import { CATEGORIES, FEATURES, HOW_IT_WORKS, TESTIMONIALS, LOGO_CLOUD, FOOTER_COLUMNS, MAIN_NAV } from '@/content/site';
import { HOME_FAQ } from '@/content/faq';

describe('FAQ accordion state (toggleId)', () => {
  it('opens a closed item', () => {
    const next = toggleId(new Set(['a']), 'b');
    expect(next.has('a')).toBe(true);
    expect(next.has('b')).toBe(true);
  });

  it('closes an open item', () => {
    const next = toggleId(new Set(['a', 'b']), 'a');
    expect(next.has('a')).toBe(false);
    expect(next.has('b')).toBe(true);
  });

  it('never mutates the previous set (React state safety)', () => {
    const prev = new Set(['a']);
    toggleId(prev, 'b');
    expect(prev.size).toBe(1);
    expect(prev.has('b')).toBe(false);
  });

  it('supports multiple open answers at once', () => {
    let state = new Set<string>();
    for (const id of ['a', 'b', 'c']) state = toggleId(state, id);
    expect(state.size).toBe(3);
  });
});

describe('home FAQ ↔ accordion wiring', () => {
  it('every FAQ item yields unique button/region ids for aria-controls', () => {
    const ids = HOME_FAQ.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ids.map((id) => `${id}-region`)).size).toBe(ids.length);
  });
});

describe('site content invariants', () => {
  it('ships exactly the ten contracted service categories', () => {
    expect(CATEGORIES).toHaveLength(10);
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(10);
    const names = CATEGORIES.map((c) => c.name.toLowerCase()).join(' ');
    for (const expected of ['syllabus', 'examination', 'results', 'registration', 'fees', 'admissions', 'hostel', 'library', 'it', 'grievance']) {
      expect(names).toContain(expected);
    }
  });

  it('every category has a positive SLA, an icon, blurb and example', () => {
    for (const c of CATEGORIES) {
      expect(c.defaultSlaHours).toBeGreaterThan(0);
      // lucide-react v1 icons are forwardRef objects, not plain functions.
      expect(c.icon).toBeTruthy();
      expect(c.blurb.length).toBeGreaterThan(30);
      expect(c.example.startsWith('“')).toBe(true);
    }
  });

  it('features each have a short anchor label and matching detail ids', () => {
    expect(FEATURES.length).toBeGreaterThanOrEqual(9);
    for (const f of FEATURES) {
      expect(f.short.length).toBeLessThanOrEqual(24);
      expect(f.id.length).toBeGreaterThan(1);
    }
    expect(new Set(FEATURES.map((f) => f.id)).size).toBe(FEATURES.length);
  });

  it('how-it-works is three sequential steps', () => {
    expect(HOW_IT_WORKS.map((s) => s.step)).toEqual([1, 2, 3]);
  });

  it('testimonials are attributed with role and institution', () => {
    expect(TESTIMONIALS.length).toBeGreaterThanOrEqual(3);
    for (const t of TESTIMONIALS) {
      expect(t.name.length).toBeGreaterThan(3);
      expect(t.role).toBeTruthy();
      expect(t.institution).toBeTruthy();
      expect(t.quote.length).toBeGreaterThan(80);
    }
  });

  it('logo band and nav/footer links are well-formed', () => {
    expect(LOGO_CLOUD.length).toBeGreaterThanOrEqual(4);
    expect(MAIN_NAV.every((l) => l.href.startsWith('/'))).toBe(true);
    expect(FOOTER_COLUMNS).toHaveLength(4);
    for (const col of FOOTER_COLUMNS) {
      expect(col.links.length).toBeGreaterThanOrEqual(3);
      expect(col.links.every((l) => l.href.startsWith('/'))).toBe(true);
    }
  });

  it('no marketing copy contains banned filler', () => {
    const corpus = [
      ...FEATURES.map((f) => f.blurb),
      ...CATEGORIES.map((c) => c.blurb),
      ...HOW_IT_WORKS.map((s) => s.body),
      ...TESTIMONIALS.map((t) => t.quote),
      ...HOME_FAQ.flatMap((f) => [f.q, f.a]),
    ].join(' ');
    expect(corpus.toLowerCase()).not.toContain('lorem');
    expect(corpus.toLowerCase()).not.toContain('revolutionis');
    expect(corpus.toLowerCase()).not.toContain('revolutioniz');
    expect(corpus).not.toMatch(/[\uD800-\uDBFF][\uDC00-\uDFFF]/); // emoji (surrogate pairs)
  });
});
