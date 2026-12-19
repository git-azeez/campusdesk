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
  if (upstream.status >= 400 || !accessToken) {
    const res = json(
      upstream.body ?? { statusCode: 401, error: 'Unauthorized', message: 'Your session has expired.' },
      401,
    );
    res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
    return res;
  }

  // `/auth/refresh` returns tokens only, so we fetch the user with the new token.
  const me = await apiProxy<User>('/auth/me', { token: accessToken });
  if (me.status >= 400 || !me.body) {
    const res = json({ statusCode: 401, error: 'Unauthorized', message: 'Your session has expired.' }, 401);
    res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
    return res;
  }

  const rotated = upstream.body?.refreshToken ?? cookieToken;
  const res = json({ user: me.body, accessToken }, 200);
  res.cookies.set(REFRESH_COOKIE, rotated, refreshCookie(rotated));
  return res;
}
