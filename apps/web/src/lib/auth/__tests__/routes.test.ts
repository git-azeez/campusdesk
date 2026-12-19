/**
 * Next route handlers `/api/auth/login` and `/api/auth/refresh`.
 *
 * The upstream Nest API is mocked at the `fetch` boundary (`apiProxy`). These
 * prove: the refresh cookie attributes as actually serialised, that the
 * refresh token never leaks into the JSON body, token rotation on refresh,
 * cookie clearing on failure, and the CSRF Origin / Sec-Fetch-Site rejection.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { POST as refreshPost } from '@/app/api/auth/refresh/route';
import { REFRESH_MAX_AGE } from '../server';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function loginRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

function refreshRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/auth/refresh', { method: 'POST', headers });
}

function setCookies(res: Response): string {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie().join('; ');
  return res.headers.get('set-cookie') ?? '';
}

const DEMO_USER = { id: 'u1', email: 'admin@northfield.test', role: 'ADMIN', firstName: 'Elena', lastName: 'Marsh' };

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/auth/login', () => {
  it('stores the refresh token in the cd_refresh cookie and returns only user + accessToken', async () => {
    fetchMock.mockResolvedValue(
      json(200, { user: DEMO_USER, accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );

    const res = await loginPost(loginRequest({ email: 'admin@northfield.test', password: 'Admin!2345' }));

    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.accessToken).toBe('access-1');
    expect(body.user).toMatchObject({ id: 'u1' });
    expect(body.refreshToken).toBeUndefined();

    const cookie = setCookies(res);
    expect(cookie).toContain('cd_refresh=refresh-1');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toContain('Path=/api/auth');
    expect(cookie).toContain(`Max-Age=${REFRESH_MAX_AGE}`);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/auth\/login$/);
    expect((init as RequestInit).method).toBe('POST');
  });

  it('rejects a missing password with 400 and per-field details, without calling upstream', async () => {
    const res = await loginPost(loginRequest({ email: 'admin@northfield.test' }));

    expect(res.status).toBe(400);
    const body = (await res.json()) as { details: { field: string }[] };
    expect(body.details.map((d) => d.field)).toContain('password');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes an upstream 401 through and clears the cookie', async () => {
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, error: 'Unauthorized', message: 'Invalid credentials' }));

    const res = await loginPost(loginRequest({ email: 'admin@northfield.test', password: 'wrong' }));

    expect(res.status).toBe(401);
    const body = (await res.json()) as { message: string };
    expect(body.message).toBe('Invalid credentials');
    expect(setCookies(res)).toContain('Max-Age=0');
  });

  it('blocks a cross-site POST (Sec-Fetch-Site) with 403 before any upstream call', async () => {
    const res = await loginPost(
      loginRequest({ email: 'admin@northfield.test', password: 'Admin!2345' }, { 'sec-fetch-site': 'cross-site' }),
    );

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks a foreign Origin with 403', async () => {
    const res = await loginPost(
      loginRequest(
        { email: 'admin@northfield.test', password: 'Admin!2345' },
        { origin: 'https://evil.example', host: 'localhost:3000' },
      ),
    );

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows a same-origin browser POST', async () => {
    fetchMock.mockResolvedValue(json(200, { user: DEMO_USER, accessToken: 'a', refreshToken: 'r' }));

    const res = await loginPost(
      loginRequest(
        { email: 'admin@northfield.test', password: 'Admin!2345' },
        { 'sec-fetch-site': 'same-origin', origin: 'http://localhost:3000', host: 'localhost:3000' },
      ),
    );

    expect(res.status).toBe(200);
  });

  it('answers 405 to the wrong method', async () => {
    const res = await loginPost(new Request('http://localhost:3000/api/auth/login', { method: 'GET' }));
    expect(res.status).toBe(405);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/refresh', () => {
  it('returns 401 when there is no refresh cookie', async () => {
    const res = await refreshPost(refreshRequest());

    expect(res.status).toBe(401);
    const body = (await res.json()) as { message: string };
    expect(body.message).toBe('No active session.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exchanges the cookie, fetches /auth/me with the new token and rotates the cookie', async () => {
    fetchMock.mockImplementation(async (input: unknown, init?: unknown) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        expect(JSON.parse(String((init as RequestInit).body))).toEqual({ refreshToken: 'old-refresh' });
        return json(200, { accessToken: 'new-access', refreshToken: 'new-refresh' });
      }
      if (url.endsWith('/auth/me')) {
        expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer new-access' });
        return json(200, DEMO_USER);
      }
      throw new Error(`unexpected upstream call: ${url}`);
    });

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=old-refresh' }));

    expect(res.status).toBe(200);
    const body = (await res.json()) as { accessToken: string; user: { id: string } };
    expect(body.accessToken).toBe('new-access');
    expect(body.user.id).toBe('u1');

    const cookie = setCookies(res);
    expect(cookie).toContain('cd_refresh=new-refresh');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toContain('Path=/api/auth');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('clears the cookie and returns 401 when upstream rejects the refresh token', async () => {
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, error: 'Unauthorized', message: 'Session expired' }));

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=dead-token' }));

    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain('Max-Age=0');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clears the cookie when the token refreshes but /auth/me fails', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) return json(200, { accessToken: 'new-access', refreshToken: 'new-refresh' });
      return json(401, { statusCode: 401, message: 'No user' });
    });

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=old-refresh' }));

    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain('Max-Age=0');
  });

  it('returns 502 and keeps the cookie when the API is unreachable', async () => {
    // apiProxy turns a thrown fetch into a 502. The token was never judged, so a
    // momentary blip must not end the session by clearing the jar.
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=still-good' }));

    expect(res.status).toBe(502);
    const cookie = setCookies(res);
    expect(cookie).not.toContain('Max-Age=0');
    expect(cookie).not.toContain('cd_refresh=');
  });

  it('persists the rotated token when the refresh lands but /auth/me is unreachable', async () => {
    // Upstream has already spent the presented token here. Dropping the rotation
    // would leave the browser holding a revoked token, and presenting that again
    // trips reuse detection and revokes every session the user has.
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) return json(200, { accessToken: 'new-access', refreshToken: 'new-refresh' });
      throw new Error('ECONNRESET');
    });

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=old-refresh' }));

    expect(res.status).toBe(502);
    const cookie = setCookies(res);
    expect(cookie).toContain('cd_refresh=new-refresh');
    expect(cookie).not.toContain('Max-Age=0');
  });

  it('passes a throttled refresh through as 429 and keeps the cookie', async () => {
    // Regression: the auth routes are rate limited, and a 429 used to be read as
    // an expired session — the handler cleared a perfectly valid cookie and
    // dumped the user on /login. A throttle is not a verdict on the credential.
    fetchMock.mockResolvedValue(
      json(429, { statusCode: 429, error: 'Too Many Requests', message: 'Too Many Requests' }),
    );

    const res = await refreshPost(refreshRequest({ cookie: 'cd_refresh=still-good' }));

    expect(res.status).toBe(429);
    const cookie = setCookies(res);
    expect(cookie).not.toContain('Max-Age=0');
    expect(cookie).not.toContain('cd_refresh=');
  });

  it('blocks a cross-site refresh with 403', async () => {
    const res = await refreshPost(refreshRequest({ 'sec-fetch-site': 'cross-site', cookie: 'cd_refresh=tok' }));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
