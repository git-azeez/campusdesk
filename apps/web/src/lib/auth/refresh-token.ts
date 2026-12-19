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

/**
 * Why a refresh did not yield a session. `expired` means the API judged the token
 * and rejected it, so the session really is gone. `unreachable` means the request
 * never got an answer: the refresh cookie is still valid, and treating that as a
 * sign-out would throw away a good session because the API blipped.
 */
export type RefreshOutcome =
  | { kind: 'ok'; result: RefreshResult }
  | { kind: 'expired' }
  | { kind: 'unreachable' };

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

/**
 * "No verdict on the credential." 502/503/504 mean the API never answered; 429
 * means it answered but declined to do the work right now. In all four cases the
 * refresh token is still live, so this must never be reported as `expired`.
 */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const RETRY_DELAY_MS = 400;

async function attempt(): Promise<RefreshOutcome> {
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      cache: 'no-store',
    });

    if (RETRYABLE_STATUS.has(res.status)) return { kind: 'unreachable' };
    if (!res.ok) return { kind: 'expired' };

    const body = (await res.json()) as Partial<RefreshResult>;
    if (!body?.accessToken || !body?.user) return { kind: 'expired' };

    tokenStore.set(body.accessToken);
    return { kind: 'ok', result: { user: body.user, accessToken: body.accessToken } };
  } catch {
    // Offline, or the proxy itself failed. Either way there is no verdict on the
    // token, so keep the one we have — it may still be valid.
    return { kind: 'unreachable' };
  }
}

let inflight: Promise<RefreshOutcome> | null = null;

/**
 * Performs (or joins) a single refresh, retrying once when the API could not be
 * reached. Retrying is safe because `/api/auth/refresh` only answers 502 when it
 * could not reach the API — nothing was rotated — or when it has already stored
 * the rotated token in the cookie. Either way the jar holds a valid token, so a
 * second attempt presents a live token rather than a spent one.
 */
export async function performRefreshDetailed(): Promise<RefreshOutcome> {
  if (typeof window === 'undefined') return { kind: 'unreachable' };
  if (inflight) return inflight;

  inflight = (async () => {
    let outcome = await attempt();
    if (outcome.kind === 'unreachable') {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      outcome = await attempt();
    }

    if (outcome.kind === 'expired') {
      tokenStore.clear();
      emitSessionLost('expired');
    } else if (outcome.kind === 'unreachable') {
      emitSessionLost('network');
    }
    return outcome;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

/**
 * Performs (or joins) a single refresh. Resolves `null` when there is no usable
 * session; callers must treat that as "signed out".
 */
export function performRefresh(): Promise<RefreshResult | null> {
  return performRefreshDetailed().then((outcome) => (outcome.kind === 'ok' ? outcome.result : null));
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
