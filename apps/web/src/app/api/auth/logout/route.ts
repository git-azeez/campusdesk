import { REFRESH_COOKIE, apiProxy, clearedRefreshCookie, guard, json, readRefreshCookie } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/logout
 * Revokes the session server-side (best effort — an expired token must not block
 * sign-out) and always clears the cookie so the browser forgets the session.
 */
export async function POST(req: Request) {
  const blocked = guard(req, 'POST');
  if (blocked) return blocked;

  const cookieToken = readRefreshCookie(req);
  if (cookieToken) {
    await apiProxy('/auth/logout', { method: 'POST', body: { refreshToken: cookieToken } });
  }

  const res = json({ ok: true }, 200);
  res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
  return res;
}
