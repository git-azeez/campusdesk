import {
  REFRESH_COOKIE,
  apiProxy,
  clearedRefreshCookie,
  guard,
  json,
  readJson,
  refreshCookie,
} from '@/lib/auth/server';
import type { Institution, User } from '@/lib/api/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SignupRequest {
  institutionName?: string;
  adminEmail?: string;
  password?: string;
  fullName?: string;
  slug?: string;
}

interface UpstreamSignup {
  institution?: Institution;
  user?: User;
  accessToken?: string;
  refreshToken?: string;
}

/**
 * POST /api/auth/signup
 * Creates an institution plus its first ADMIN (CONTRACT §3). Signs the new admin
 * straight in by setting the refresh cookie.
 */
export async function POST(req: Request) {
  const blocked = guard(req, 'POST');
  if (blocked) return blocked;

  const body = await readJson<SignupRequest>(req);
  const institutionName = body.institutionName?.trim();
  const adminEmail = body.adminEmail?.trim();
  const password = body.password;
  const fullName = body.fullName?.trim();
  const slug = body.slug?.trim();

  const details: { field: string; message: string }[] = [];
  if (!institutionName) details.push({ field: 'institutionName', message: 'Institution name is required.' });
  if (!adminEmail) details.push({ field: 'adminEmail', message: 'Work email is required.' });
  if (!password || password.length < 8) details.push({ field: 'password', message: 'Use at least 8 characters.' });
  if (!fullName) details.push({ field: 'fullName', message: 'Your full name is required.' });

  if (details.length) {
    return json(
      {
        statusCode: 400,
        error: 'Bad Request',
        message: 'Some details are missing. Check the highlighted fields.',
        details,
      },
      400,
    );
  }

  const upstream = await apiProxy<UpstreamSignup>('/auth/signup', {
    method: 'POST',
    body: slug
      ? { institutionName, adminEmail, password, fullName, slug }
      : { institutionName, adminEmail, password, fullName },
  });

  if (upstream.status >= 400 || !upstream.body?.refreshToken || !upstream.body.accessToken || !upstream.body.user) {
    const payload = upstream.body ?? {
      statusCode: upstream.status,
      error: 'Bad Request',
      message: 'We could not create your institution. Please try again.',
    };
    const res = json(payload, upstream.status >= 400 ? upstream.status : 400);
    res.cookies.set(REFRESH_COOKIE, '', clearedRefreshCookie());
    return res;
  }

  const res = json(
    {
      user: upstream.body.user,
      accessToken: upstream.body.accessToken,
      institution: upstream.body.institution ?? null,
    },
    201,
  );
  res.cookies.set(REFRESH_COOKIE, upstream.body.refreshToken, refreshCookie(upstream.body.refreshToken));
  return res;
}
