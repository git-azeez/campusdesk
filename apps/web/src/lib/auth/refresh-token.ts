'use client';

/**
 * Silent session refresh.
 *
 * `POST /api/auth/refresh` reads the httpOnly `cd_refresh` cookie on the server,
 * exchanges it at the Nest API and returns `{ user, accessToken }`. The access
 * token is stored in memory only. Concurrent callers are queued behind a single
 * in-flight request so a burst of 401s produces exactly one rotation.
 */
import { tokenStore } from '@/lib/api/tokenStore';
import type { User } from '@/lib/api/types';

export interface RefreshResult {
  user: User;
  accessToken: string;
}

type SessionLostListener = (reason: 'expired' | 'network') => void;

const listeners = new Set<SessionLostListener>();

/** Subscribe to "the refresh cookie is gone/expired" — the shell redirects. */
export function onSessionLost(listener: SessionLostListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitSessionLost(reason: 'expired' | 'network') {
  // forEach rather than for..of: the project's tsconfig sets no explicit
  // target, so iterating a Set directly needs downlevelIteration.
  listeners.forEach((listener) => {
    try {
      listener(reason);
    } catch {
      // A broken listener must never take the whole app down.
    }
  });
}

let inflight: Promise<RefreshResult | null> | null = null;

/**
 * Performs (or joins) a single refresh. Resolves `null` when there is no usable
 * session; callers must treat that as "signed out".
 */
export function performRefresh(): Promise<RefreshResult | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        cache: 'no-store',
      });

      if (!res.ok) {
        tokenStore.clear();
        emitSessionLost('expired');
        return null;
      }

      const body = (await res.json()) as Partial<RefreshResult>;
      if (!body?.accessToken || !body?.user) {
        tokenStore.clear();
        emitSessionLost('expired');
        return null;
      }

      tokenStore.set(body.accessToken);
      return { user: body.user, accessToken: body.accessToken };
    } catch {
      // Offline / API down. Keep the token we have (it may still be valid) and
      // let the caller surface a network error rather than signing the user out.
      return null;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/** Used by the API client on a 401: returns a fresh token, or null. */
export async function refreshAccessToken(): Promise<string | null> {
  const result = await performRefresh();
  return result?.accessToken ?? null;
}

/** Test/diagnostic helper: is a refresh currently running? */
export function isRefreshing(): boolean {
  return inflight !== null;
}
