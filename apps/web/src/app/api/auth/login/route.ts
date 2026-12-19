import {
  REFRESH_COOKIE,
  apiProxy,
  clearedRefreshCookie,
  guard,
  json,
  readJson,
  refreshCookie,
} from '@/lib/auth/server';
import type { User } from '@/lib/api/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface LoginRequest {
  email?: string;
  password?: string;
  /** Optional: disambiguates an email that exists at more than one institution. */
  institutionCode?: string;
}

interface UpstreamLogin {
  user?: User;
  accessToken?: string;
  refreshToken?: string;
}

/**
 * POST /api/auth/login
 * Proxies to `POST {API_INTERNAL_URL}/auth/login`, stores the refresh token in
 * the httpOnly `cd_refresh` cookie and returns `{ user, accessToken }` only.
 */
export async function POST(req: Request) {
  const blocked = guard(req, 'POST');
  if (blocked) return blocked;

  const body = await readJson<LoginRequest>(req);
  const email = body.email?.trim();
  const password = body.password;

  if (!email || !password) {
    return json(
      {
        statusCode: 400,
        error: 'Bad Request',
        message: 'Enter your email address and password.',
        details: [
          ...(email ? [] : [{ field: 'email', message: 'Email is required.' }]),
          ...(password ? [] : [{ field: 'password', message: 'Password is required.' }]),
        ],
      },
      400,
    );
  }

  const institutionCode = body.institutionCode?.trim();
  const upstream = await apiProxy<UpstreamLogin>('/auth/login', {
    method: 'POST',
    // Emails are unique *per institution*, so the code is only forwarded when
    // the student actually supplied one (the API rejects unknown fields).
    body: institutionCode ? { email, password, institutionCode } : { email, password },
  });

  if (upstream.status >= 400 || !upstream.body?.refreshToken || !upstream.body.accessToken || !upstream.body.user) {
    const payload = upstream.body ?? {
      statusCode: upstream.status,
      error: 'Unauthorized',
      message: 'Sign-in failed. Please try again.',
    };
    const res = json(payload, upstream.status >= 400 ? upstream.status : 401);
    res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
    return res;
  }

  const res = json({ user: upstream.body.user, accessToken: upstream.body.accessToken }, 200);
  res.cookies.set(REFRESH_COOKIE, upstream.body.refreshToken, refreshCookie(upstream.body.refreshToken));
  return res;
}
