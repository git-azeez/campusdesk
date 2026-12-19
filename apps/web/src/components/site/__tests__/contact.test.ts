import { describe, it, expect } from 'vitest';
import {
  contactSchema,
  newsletterSchema,
  contactRequestSchema,
  ROLES,
} from '@/content/contact';

const VALID = {
  name: 'Dr. Mira Halvorsen',
  email: 'm.halvorsen@aldenburg.ac.eu',
  institution: 'Aldenburg University',
  role: 'Registrar',
  message: 'We would like a walkthrough for the exams office ahead of results week.',
  consent: true,
  website: '',
};

describe('contactSchema', () => {
  it('accepts a complete, valid institutional submission', () => {
    const res = contactSchema.safeParse(VALID);
    expect(res.success).toBe(true);
  });

  it('accepts an omitted optional role', () => {
    expect(contactSchema.safeParse({ ...VALID, role: '' }).success).toBe(true);
    expect(contactSchema.safeParse({ ...VALID, role: undefined }).success).toBe(true);
  });

  it('rejects a filled honeypot field', () => {
    const res = contactSchema.safeParse({ ...VALID, website: 'http://spam.example' });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.flatten().fieldErrors.website?.length).toBeGreaterThan(0);
    }
  });

  it('rejects free-mail providers with an institutional-email message', () => {
    const res = contactSchema.safeParse({ ...VALID, email: 'buyer@gmail.com' });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0].message).toMatch(/institutional/i);
    }
  });

  it('rejects malformed addresses, short names and short messages', () => {
    expect(contactSchema.safeParse({ ...VALID, email: 'not-an-email' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...VALID, name: 'M' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...VALID, message: 'too short' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...VALID, institution: '' }).success).toBe(false);
  });

  it('rejects unconsented submissions', () => {
    const res = contactSchema.safeParse({ ...VALID, consent: false });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.flatten().fieldErrors.consent?.[0]).toMatch(/privacy notice/i);
    }
  });

  it('trims surrounding whitespace before validating', () => {
    const res = contactSchema.safeParse({ ...VALID, name: '  Mira Halvorsen  ', message: `  ${VALID.message}  ` });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.name).toBe('Mira Halvorsen');
  });

  it('caps runaway payloads', () => {
    expect(contactSchema.safeParse({ ...VALID, message: 'x'.repeat(5001) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...VALID, name: 'x'.repeat(121) }).success).toBe(false);
  });

  it('exposes a non-empty role list for the select', () => {
    expect(ROLES.length).toBeGreaterThan(3);
    expect(new Set(ROLES).size).toBe(ROLES.length);
  });
});

describe('newsletterSchema', () => {
  it('accepts consented institutional or personal addresses', () => {
    expect(newsletterSchema.safeParse({ email: 'registrar@uni.eu', consent: true, website: '' }).success).toBe(true);
    // Newsletter is open to individuals — no free-mail restriction here.
    expect(newsletterSchema.safeParse({ email: 'someone@gmail.com', consent: true }).success).toBe(true);
  });

  it('rejects missing consent, bad addresses and honeypots', () => {
    expect(newsletterSchema.safeParse({ email: 'registrar@uni.eu', consent: false }).success).toBe(false);
    expect(newsletterSchema.safeParse({ email: 'nope', consent: true }).success).toBe(false);
    expect(newsletterSchema.safeParse({ email: 'a@b.eu', consent: true, website: 'bot' }).success).toBe(false);
  });
});

describe('contactRequestSchema (API route payload)', () => {
  it('routes message payloads to the full contact schema', () => {
    const res = contactRequestSchema.safeParse({ kind: 'message', ...VALID });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.kind).toBe('message');
  });

  it('routes newsletter payloads to the newsletter schema', () => {
    const res = contactRequestSchema.safeParse({ kind: 'newsletter', email: 'r@uni.eu', consent: true });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.kind).toBe('newsletter');
  });

  it('rejects unknown kinds and cross-shaped payloads', () => {
    expect(contactRequestSchema.safeParse({ kind: 'spam', email: 'a@b.eu', consent: true }).success).toBe(false);
    // A "message" kind without the message fields must fail.
    expect(contactRequestSchema.safeParse({ kind: 'message', email: 'a@b.eu', consent: true }).success).toBe(false);
  });
});
