'use client';

/**
 * Session context.
 *
 * Holds `{ user, accessToken, status }` in memory for the lifetime of the tab.
 * On mount it POSTs `/api/auth/refresh`, which reads the httpOnly `cd_refresh`
 * cookie server-side and silently restores a session — so a page refresh keeps
 * you signed in without the access token ever being persisted in the browser.
 *
 * Mounted by `(portal)/layout.tsx` and by the login/signup layouts. It is NOT in
 * the root layout (core-owned), which is why public marketing pages never pay
 * for a refresh round-trip.
 */
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { parseApiError, type FieldErrors } from '@/lib/api/errors';
import { tokenStore } from '@/lib/api/tokenStore';
import type { User } from '@/lib/api/types';
import { onSessionLost, performRefresh, type RefreshResult } from './refresh-token';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface LoginInput {
  email: string;
  password: string;
  institutionCode?: string;
}

export interface SignupInput {
  institutionName: string;
  adminEmail: string;
  password: string;
  fullName: string;
  slug?: string;
}

export interface AuthResult {
  ok: boolean;
  user?: User;
  accessToken?: string;
  status: number;
  message?: string;
  fieldErrors: FieldErrors;
}

export interface SessionValue {
  user: User | null;
  accessToken: string | null;
  status: SessionStatus;
  /** True once the mount-time silent refresh has settled. */
  initialised: boolean;
  login: (input: LoginInput) => Promise<AuthResult>;
  signup: (input: SignupInput) => Promise<AuthResult>;
  logout: () => Promise<void>;
  /** Force a silent refresh. Resolves false when there is no usable session. */
  refresh: () => Promise<boolean>;
  /** Adopt a user object returned by e.g. `PATCH /auth/me`. */
  setUser: (user: User | null) => void;
}

const SessionContext = React.createContext<SessionValue | null>(null);

function okResult(result: RefreshResult, status: number): AuthResult {
  return { ok: true, user: result.user, status, fieldErrors: {} };
}

async function postAuth(path: '/api/auth/login' | '/api/auth/signup', body: unknown): Promise<AuthResult> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      message: 'Cannot reach CampusDesk right now. Check your connection and try again.',
      fieldErrors: {},
    };
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const parsed = parseApiError(res.status, payload);
    return { ok: false, status: parsed.status, message: parsed.message, fieldErrors: parsed.fieldErrors };
  }

  const data = (payload ?? {}) as Partial<RefreshResult>;
  if (!data.accessToken || !data.user) {
    return { ok: false, status: res.status, message: 'Sign-in succeeded but no session was returned.', fieldErrors: {} };
  }

  tokenStore.set(data.accessToken);
  return { ...okResult({ user: data.user, accessToken: data.accessToken }, res.status), accessToken: data.accessToken };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUserState] = React.useState<User | null>(null);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<SessionStatus>('loading');
  const [initialised, setInitialised] = React.useState(false);

  const signOutLocally = React.useCallback(() => {
    tokenStore.clear();
    setUserState(null);
    setAccessToken(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [queryClient]);

  // Silent restore from the httpOnly cookie.
  React.useEffect(() => {
    let cancelled = false;

    void (async () => {
      const result = await performRefresh();
      if (cancelled) return;
      if (result) {
        setUserState(result.user);
        setAccessToken(result.accessToken);
        setStatus('authenticated');
      } else {
        tokenStore.clear();
        setStatus('unauthenticated');
      }
      setInitialised(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Only a rejected refresh means "signed out". `network` means the API never
  // answered, which is not evidence the session is gone — signing out on a blip
  // discards a valid refresh cookie and dumps the user on /login.
  React.useEffect(
    () =>
      onSessionLost((reason) => {
        if (reason === 'expired') signOutLocally();
      }),
    [signOutLocally],
  );

  const adopt = React.useCallback((result: RefreshResult) => {
    setUserState(result.user);
    setAccessToken(result.accessToken);
    setStatus('authenticated');
  }, []);

  const value = React.useMemo<SessionValue>(
    () => ({
      user,
      accessToken,
      status,
      initialised,
      setUser: (next) => {
        setUserState(next);
        if (next) setStatus('authenticated');
      },
      login: async (input) => {
        const result = await postAuth('/api/auth/login', {
          email: input.email.trim(),
          password: input.password,
          ...(input.institutionCode?.trim() ? { institutionCode: input.institutionCode.trim() } : {}),
        });
        if (result.ok && result.user) adopt({ user: result.user, accessToken: result.accessToken ?? '' });
        return result;
      },
      signup: async (input) => {
        const result = await postAuth('/api/auth/signup', {
          institutionName: input.institutionName.trim(),
          adminEmail: input.adminEmail.trim(),
          password: input.password,
          fullName: input.fullName.trim(),
          ...(input.slug?.trim() ? { slug: input.slug.trim() } : {}),
        });
        if (result.ok && result.user) adopt({ user: result.user, accessToken: result.accessToken ?? '' });
        return result;
      },
      logout: async () => {
        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            headers: { Accept: 'application/json' },
            credentials: 'include',
            cache: 'no-store',
          });
        } catch {
          // Signing out locally is enough if the server is unreachable.
        }
        signOutLocally();
      },
      refresh: async () => {
        const result = await performRefresh();
        if (!result) {
          signOutLocally();
          return false;
        }
        adopt(result);
        return true;
      },
    }),
    [accessToken, adopt, initialised, signOutLocally, status, user],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = React.useContext(SessionContext);
  if (!context) {
    throw new Error('useSession() must be used inside <SessionProvider> (mounted by the (portal) and auth layouts).');
  }
  return context;
}

/** Convenience predicate used for role-gated navigation. */
export function hasRole(user: User | null, ...roles: User['role'][]): boolean {
  return Boolean(user && roles.includes(user.role));
}

export const isStaffLike = (user: User | null): boolean =>
  hasRole(user, 'STAFF', 'ADMIN', 'SUPER_ADMIN');
