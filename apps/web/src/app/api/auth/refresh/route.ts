import {
  REFRESH_COOKIE,
  apiProxy,
  clearedRefreshCookie,
  guard,
  json,
  readRefreshCookie,
  refreshCookie,
} from '@/lib/auth/server';
import type { User } from '@/lib/api/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface UpstreamRefresh {
  accessToken?: string;
  refreshToken?: string;
}

/** The only statuses that mean "the API looked at this credential and rejected it". */
const SESSION_REJECTED = new Set([401, 403]);

/**
 * A failure that says nothing about the credential. Report the real status and
 * leave the cookie alone so the client retries instead of signing the user out.
 * `keepCookie` is passed once upstream has already rotated: the replacement has
 * to reach the browser whatever else fails, because leaving the spent token in
 * the jar trips reuse detection on the next call and revokes every session the
 * user has.
 */
function transient(status: number, keepCookie?: string) {
  const code = status >= 400 ? status : 502;
  const res = json(
    {
      statusCode: code,
      error: code === 429 ? 'Too Many Requests' : 'Bad Gateway',
      message:
        code === 429
          ? 'Too many requests — try again in a moment.'
          : 'The CampusDesk API did not respond.',
    },
    code,
  );
  if (keepCookie) res.cookies.set(REFRESH_COOKIE, keepCookie, refreshCookie(keepCookie));
  return res;
}

/**
 * POST /api/auth/refresh
 * Exchanges the httpOnly cookie for a fresh access token (and a rotated refresh
 * token) and returns `{ user, accessToken }`. Called by `SessionProvider` on
 * mount and by the API client on a 401.
 */
export async function POST(req: Request) {
  const blocked = guard(req, 'POST');
  if (blocked) return blocked;

  const cookieToken = readRefreshCookie(req);
  if (!cookieToken) {
    return json({ statusCode: 401, error: 'Unauthorized', message: 'No active session.' }, 401);
  }

  const upstream = await apiProxy<UpstreamRefresh>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: cookieToken },
  });

  const accessToken = upstream.body?.accessToken;
  if (!accessToken) {
    // Only the API's own 401/403 means the credential is dead. A 429 (the auth
    // routes are throttled), an upstream 5xx, apiProxy's 502 "could not reach the
    // API" or a 200 with a malformed body all leave the refresh token perfectly
    // valid — clearing the cookie on any of them signs a user out over a
    // transient condition and throws away a session that still works.
    if (SESSION_REJECTED.has(upstream.status)) {
      const res = json(
        upstream.body ?? {
          statusCode: upstream.status,
          error: upstream.status === 403 ? 'Forbidden' : 'Unauthorized',
          message: 'Your session has expired.',
        },
        upstream.status,
      );
      res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
      return res;
    }
    return transient(upstream.status);
  }

  const rotated = upstream.body?.refreshToken ?? cookieToken;

  // `/auth/refresh` returns tokens only, so we fetch the user with the new token.
  const me = await apiProxy<User>('/auth/me', { token: accessToken });
  if (me.status >= 400 || !me.body) {
    if (SESSION_REJECTED.has(me.status)) {
      const res = json(
        { statusCode: me.status, error: 'Unauthorized', message: 'Your session has expired.' },
        me.status,
      );
      res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
      return res;
    }
    return transient(me.status, rotated);
  }

  const res = json({ user: me.body, accessToken }, 200);
  res.cookies.set(REFRESH_COOKIE, rotated, refreshCookie(rotated));
  return res;
}
