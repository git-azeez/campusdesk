/**
 * POST /api/contact — marketing-site contact + newsletter endpoint.
 *
 * Validates with the shared zod schemas (honeypot included), rate-limits per
 * IP in memory, then forwards to the API's public contact endpoint. If the API
 * is unreachable we return a 502 with `fallbackEmail` so the client can show
 * the "email us directly" path instead of a dead end.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { contactRequestSchema } from '@/content/contact';
import { SUPPORT_EMAIL } from '@/content/site';
import { SlidingWindowRateLimiter } from './rate-limit';

export const runtime = 'nodejs';
// One VM, low traffic: keep the limiter for the lifetime of the process.
export const dynamic = 'force-dynamic';

const limiter = new SlidingWindowRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });
const newsletterLimiter = new SlidingWindowRateLimiter({ limit: 20, windowMs: 60 * 60 * 1000 });
setInterval(() => {
  limiter.sweep();
  newsletterLimiter.sweep();
}, 10 * 60 * 1000).unref?.();

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

function apiBase(): string | null {
  return process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? null;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = contactRequestSchema.safeParse(body);
  if (!parsed.success) {
    // A filled honeypot is a bot: pretend success, do nothing (do not leak
    // which rule failed to automated submissions).
    const flat = parsed.error.flatten();
    if (flat.fieldErrors.website?.length) {
      return NextResponse.json({ ok: true });
    }
    const firstMessage =
      Object.values(flat.fieldErrors).flat()[0] ?? flat.formErrors[0] ?? 'Please check the form.';
    return NextResponse.json(
      { ok: false, message: firstMessage, fieldErrors: flat.fieldErrors },
      { status: 422 },
    );
  }

  const ip = clientIp(req);
  const data = parsed.data;
  const hit =
    data.kind === 'newsletter' ? newsletterLimiter.take(`nl:${ip}`) : limiter.take(`msg:${ip}`);
  if (!hit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: 'Too many requests from this address. Please try again later.',
        retryAfterSec: hit.retryAfterSec,
      },
      { status: 429, headers: { 'Retry-After': String(hit.retryAfterSec) } },
    );
  }

  const base = apiBase();
  if (!base) {
    return NextResponse.json(
      { ok: false, message: 'The contact service is not configured.', fallbackEmail: SUPPORT_EMAIL },
      { status: 503 },
    );
  }

  // The upstream public endpoint takes one shape; newsletters ride along as a
  // clearly-labelled message so a human sees the subscription request.
  const payload =
    data.kind === 'newsletter'
      ? {
          name: 'Newsletter subscriber',
          email: data.email,
          institutionName: undefined,
          role: 'newsletter',
          message: `Requested the CampusDesk Registrar's Digest via campusdesk.eu.`,
        }
      : {
          name: data.name,
          email: data.email,
          institutionName: data.institution,
          role: data.role || undefined,
          message: data.message,
        };

  try {
    const upstream = await fetch(`${base.replace(/\/$/, '')}/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) {
      return NextResponse.json(
        {
          ok: false,
          message: 'We could not record your message right now.',
          fallbackEmail: SUPPORT_EMAIL,
        },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message: 'The contact service is unreachable at the moment.',
        fallbackEmail: SUPPORT_EMAIL,
      },
      { status: 502 },
    );
  }
}
