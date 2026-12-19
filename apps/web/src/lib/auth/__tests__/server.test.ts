/**
 * lib/auth/server.ts — refresh-cookie attributes, the CSRF verdict and the
 * shared handler guard. All pure; no network, no Next runtime beyond
 * `NextResponse`, which works on plain Node 18+.
 */
import { describe, expect, it } from 'vitest';
import {
  REFRESH_COOKIE,
  REFRESH_MAX_AGE,
  badRequest,
  clearedRefreshCookie,
  csrfVerdictFromRequest,
  evaluateCsrf,
  forbidden,
  guard,
  json,
  parseCookies,
  readRefreshCookie,
  refreshCookie,
} from '../server';

function request(method: string, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/auth/login', { method, headers });
}

describe('refresh cookie attributes', () => {
  it('is httpOnly, lax, scoped to /api/auth and lives 30 days', () => {
    const cookie = refreshCookie('token-123');
    expect(cookie).toMatchObject({
      value: 'token-123',
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: REFRESH_MAX_AGE,
    });
    expect(REFRESH_MAX_AGE).toBe(60 * 60 * 24 * 30);
  });

  it('is only flagged Secure in production', () => {
    // vitest runs with NODE_ENV=test; the attribute must follow the env, not
    // be hard-coded either way.
    expect(refreshCookie('t').secure).toBe(process.env.NODE_ENV === 'production');
  });

  it('clears by expiring immediately with an empty value', () => {
    const cleared = clearedRefreshCookie();
    expect(cleared.value).toBe('');
    expect(cleared.maxAge).toBe(0);
    expect(cleared.httpOnly).toBe(true);
    expect(cleared.path).toBe('/api/auth');
  });

  it('names the cookie the client-side refresh expects', () => {
    expect(REFRESH_COOKIE).toBe('cd_refresh');
  });
});

describe('evaluateCsrf', () => {
  it('accepts same-origin, same-site and direct-navigation fetch metadata', () => {
    expect(evaluateCsrf({ secFetchSite: 'same-origin' })).toEqual({ ok: true });
    expect(evaluateCsrf({ secFetchSite: 'same-site' })).toEqual({ ok: true });
    expect(evaluateCsrf({ secFetchSite: 'none' })).toEqual({ ok: true });
  });

  it('rejects cross-site Sec-Fetch-Site', () => {
    const verdict = evaluateCsrf({ secFetchSite: 'cross-site' });
    expect(verdict.ok).toBe(false);
    expect(verdict.reason).toContain('cross-site');
  });

  it('rejects a foreign Origin even without Sec-Fetch-Site', () => {
    const verdict = evaluateCsrf({ origin: 'https://evil.example', host: 'localhost:3000' });
    expect(verdict.ok).toBe(false);
    expect(verdict.reason).toContain('evil.example');
  });

  it('accepts a matching Origin, case-insensitively on host', () => {
    expect(evaluateCsrf({ origin: 'http://LocalHost:3000', host: 'localhost:3000' })).toEqual({ ok: true });
  });

  it('rejects a malformed Origin', () => {
    expect(evaluateCsrf({ origin: 'not a url', host: 'localhost:3000' }).ok).toBe(false);
  });

  it('allows requests with neither header (non-browser clients cannot carry the lax cookie)', () => {
    expect(evaluateCsrf({})).toEqual({ ok: true });
  });

  it('reads the verdict from a real Request via csrfVerdictFromRequest', () => {
    expect(csrfVerdictFromRequest(request('POST', { 'sec-fetch-site': 'same-origin' })).ok).toBe(true);
    expect(csrfVerdictFromRequest(request('POST', { 'sec-fetch-site': 'cross-site' })).ok).toBe(false);
  });
});

describe('guard', () => {
  it('lets a clean same-origin POST through', () => {
    expect(guard(request('POST', { 'sec-fetch-site': 'same-origin' }), 'POST')).toBeNull();
  });

  it('rejects the wrong method with 405', async () => {
    const blocked = guard(request('GET'), 'POST');
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(405);
    const body = (await blocked?.json()) as { error: string };
    expect(body.error).toBe('Method Not Allowed');
  });

  it('rejects a cross-site POST with 403 before any upstream work', async () => {
    const blocked = guard(request('POST', { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example', host: 'localhost:3000' }), 'POST');
    expect(blocked?.status).toBe(403);
    const body = (await blocked?.json()) as { statusCode: number; details: { field: string }[] };
    expect(body.statusCode).toBe(403);
    expect(body.details[0].field).toBe('origin');
  });
});

describe('cookie parsing', () => {
  it('parses multiple cookies and decodes values', () => {
    const parsed = parseCookies('a=1; cd_refresh=abc%2Fdef; b=2');
    expect(parsed).toEqual({ a: '1', cd_refresh: 'abc/def', b: '2' });
  });

  it('ignores malformed segments', () => {
    expect(parseCookies('novalue; =orphan; ok=yes')).toEqual({ ok: 'yes' });
    expect(parseCookies(null)).toEqual({});
  });

  it('reads the refresh cookie, treating empty as absent', () => {
    expect(readRefreshCookie(request('POST', { cookie: 'other=1; cd_refresh=tok' }))).toBe('tok');
    expect(readRefreshCookie(request('POST', { cookie: 'cd_refresh=' }))).toBeNull();
    expect(readRefreshCookie(request('POST'))).toBeNull();
  });
});

describe('response helpers', () => {
  it('json() sets no-store and the given status', async () => {
    const res = json({ ok: true }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ ok: true });
  });

  it('badRequest() follows the CONTRACT §2 error envelope', async () => {
    const res = badRequest('Enter your password', [{ field: 'password', message: 'required' }]);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { statusCode: number; error: string; message: string; details: unknown[] };
    expect(body).toMatchObject({ statusCode: 400, error: 'Bad Request', message: 'Enter your password' });
    expect(body.details).toHaveLength(1);
  });

  it('forbidden() carries the rejection reason in details', async () => {
    const res = forbidden('Sec-Fetch-Site: cross-site');
    expect(res.status).toBe(403);
    const body = (await res.json()) as { details: { field: string; message: string }[] };
    expect(body.details[0]).toEqual({ field: 'origin', message: 'Sec-Fetch-Site: cross-site' });
  });
});
