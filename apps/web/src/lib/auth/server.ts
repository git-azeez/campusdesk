/**
 * Server-only auth helpers (Next route handlers under `/api/auth/*`).
 *
 * The browser never talks to the Nest API directly for auth: these handlers
 * proxy to `API_INTERNAL_URL`, keep the refresh token in an httpOnly cookie that
 * is scoped to `path: /api/auth`, and hand back only `{ user, accessToken }`.
 * Access tokens are therefore never persisted client-side.
 */
import { NextResponse } from 'next/server';

/** Structurally compatible with `ResponseCookie` without importing internals. */
export interface CookieOptions {
  value: string;
  httpOnly: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  secure: boolean;
  path: string;
  maxAge: number;
}

export const API_INTERNAL_URL: string =
  process.env.API_INTERNAL_URL?.replace(/\/$/, '') ||
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
  'http://localhost:4000/api/v1';

export const REFRESH_COOKIE = 'cd_refresh';
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, matching JWT_REFRESH_TTL_DAYS

export function refreshCookie(token: string): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: REFRESH_MAX_AGE,
    value: token,
  };
}

export function clearedRefreshCookie(): CookieOptions {
  return { ...refreshCookie(''), maxAge: 0 };
}

// ------------------------------------------------------------------- CSRF ---

const ALLOWED_FETCH_SITES = new Set(['same-origin', 'same-site', 'none']);

export interface CsrfVerdict {
  ok: boolean;
  reason?: string;
}

/**
 * Pure, testable CSRF verdict.
 *
 * A browser-driven cross-site POST always carries `Sec-Fetch-Site: cross-site`
 * (modern browsers) or a foreign `Origin` (older ones). Both are rejected.
 * Requests with neither header are non-browser clients (curl, e2e tests) and are
 * allowed — they cannot carry the cookie anyway because it is `sameSite=lax`.
 */
export function evaluateCsrf(headers: {
  secFetchSite?: string | null;
  origin?: string | null;
  host?: string | null;
}): CsrfVerdict {
  const site = headers.secFetchSite?.trim().toLowerCase();
  if (site && !ALLOWED_FETCH_SITES.has(site)) {
    return { ok: false, reason: `Sec-Fetch-Site: ${site}` };
  }

  const origin = headers.origin?.trim();
  const host = headers.host?.trim();
  if (origin && host) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return { ok: false, reason: 'Malformed Origin header' };
    }
    if (originHost.toLowerCase() !== host.toLowerCase()) {
      return { ok: false, reason: `Origin ${originHost} does not match Host ${host}` };
    }
  }

  return { ok: true };
}

export function csrfVerdictFromRequest(req: Request): CsrfVerdict {
  return evaluateCsrf({
    secFetchSite: req.headers.get('sec-fetch-site'),
    origin: req.headers.get('origin'),
    host: req.headers.get('host'),
  });
}

export function forbidden(reason: string): NextResponse {
  return NextResponse.json(
    {
      statusCode: 403,
      error: 'Forbidden',
      message: 'Cross-site request blocked. Reload the page and try again.',
      details: [{ field: 'origin', message: reason }],
    },
    { status: 403, headers: { 'Cache-Control': 'no-store' } },
  );
}

// ------------------------------------------------------------------ proxy ---

export interface ProxyResult<T> {
  status: number;
  body: T | null;
}

/**
 * Forwards a call to the Nest API. The upstream error body is passed through
 * verbatim so the browser can surface `message` and per-field `details`.
 */
export async function apiProxy<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string | null; timeoutMs?: number } = {},
): Promise<ProxyResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 15_000);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.token) headers.Authorization = `Bearer ${init.token}`;

    const res = await fetch(`${API_INTERNAL_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
      cache: 'no-store',
    });

    const text = await res.text();
    let parsed: T | null = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as T;
      } catch {
        parsed = { message: text.slice(0, 300) } as T;
      }
    }
    return { status: res.status, body: parsed };
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : 'upstream unreachable';
    return {
      status: 502,
      body: {
        statusCode: 502,
        error: 'Bad Gateway',
        message: `The CampusDesk API did not respond (${detail}).`,
      } as T,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

export function badRequest(message: string, details: unknown[] = []): NextResponse {
  return json({ statusCode: 400, error: 'Bad Request', message, details }, 400);
}

/**
 * Parses a `Cookie` request header. Kept pure (rather than reaching for
 * `NextRequest.cookies`) so the auth handlers can be unit-tested with a plain
 * `Request`.
 */
export function parseCookies(header: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const name = part.slice(0, eq).trim();
    if (!name) continue;
    out[name] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

export function readRefreshCookie(req: Request): string | null {
  const value = parseCookies(req.headers.get('cookie'))[REFRESH_COOKIE];
  return value && value.length > 0 ? value : null;
}

/**
 * Every auth handler starts with this. Returns a 403/405 response to send
 * immediately, or `null` when the request may proceed.
 */
export function guard(req: Request, allowedMethod: string): NextResponse | null {
  if (req.method !== allowedMethod) {
    return json({ statusCode: 405, error: 'Method Not Allowed', message: `${allowedMethod} only.` }, 405);
  }
  const verdict = csrfVerdictFromRequest(req);
  if (!verdict.ok) return forbidden(verdict.reason ?? 'cross-site');
  return null;
}
