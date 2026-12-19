/**
 * lib/auth/refresh-token.ts — the client-side silent refresh.
 *
 * `fetch('/api/auth/refresh')` is mocked at the boundary. Proves the token
 * store transitions, the session-lost signal, single-flight behaviour for
 * concurrent callers, and the deliberate "keep the token" behaviour when the
 * network itself fails.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRefreshing, onSessionLost, performRefresh, performRefreshDetailed, refreshAccessToken } from '../refresh-token';
import { tokenStore } from '@/lib/api/tokenStore';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const DEMO_USER = { id: 'u1', email: 'admin@northfield.test', role: 'ADMIN' };

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  tokenStore.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe('performRefresh', () => {
  it('stores the access token and resolves user + token on success', async () => {
    fetchMock.mockResolvedValue(json(200, { accessToken: 'access-1', user: DEMO_USER }));

    const result = await performRefresh();

    expect(result).toEqual({ accessToken: 'access-1', user: DEMO_USER });
    expect(tokenStore.get()).toBe('access-1');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(isRefreshing()).toBe(false);
  });

  it('clears the token store and emits "expired" on a 401', async () => {
    tokenStore.set('stale');
    const lost = vi.fn();
    const unsubscribe = onSessionLost(lost);
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, message: 'No active session.' }));

    const result = await performRefresh();

    expect(result).toBeNull();
    expect(tokenStore.get()).toBeNull();
    expect(lost).toHaveBeenCalledWith('expired');

    unsubscribe();
    fetchMock.mockResolvedValue(json(401, {}));
    await performRefresh();
    expect(lost).toHaveBeenCalledTimes(1); // unsubscribed listeners stay silent
  });

  it('treats a body without user/accessToken as a lost session', async () => {
    tokenStore.set('stale');
    const lost = vi.fn();
    onSessionLost(lost);
    fetchMock.mockResolvedValue(json(200, { accessToken: 'access-only' }));

    await expect(performRefresh()).resolves.toBeNull();
    expect(tokenStore.get()).toBeNull();
    expect(lost).toHaveBeenCalledWith('expired');
  });

  it('keeps the token and reports a network failure when the API never answers', async () => {
    tokenStore.set('maybe-still-valid');
    const lost = vi.fn();
    onSessionLost(lost);
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(performRefresh()).resolves.toBeNull();
    expect(tokenStore.get()).toBe('maybe-still-valid');
    // 'network', never 'expired': the shell only signs out on the latter.
    expect(lost).toHaveBeenCalledWith('network');
    expect(lost).not.toHaveBeenCalledWith('expired');
    // One retry before giving up.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats a 502 from the proxy as unreachable, not as an expired session', async () => {
    tokenStore.set('maybe-still-valid');
    const lost = vi.fn();
    onSessionLost(lost);
    fetchMock.mockResolvedValue(json(502, { statusCode: 502, message: 'The CampusDesk API did not respond.' }));

    await expect(performRefreshDetailed()).resolves.toEqual({ kind: 'unreachable' });
    expect(tokenStore.get()).toBe('maybe-still-valid');
    expect(lost).toHaveBeenCalledWith('network');
  });

  it('treats a 429 throttle as unreachable, not as an expired session', async () => {
    // The auth routes are rate limited. Being throttled is not a verdict on the
    // refresh token, so the user must stay signed in and simply retry.
    tokenStore.set('maybe-still-valid');
    const lost = vi.fn();
    onSessionLost(lost);
    fetchMock.mockResolvedValue(json(429, { statusCode: 429, message: 'Too Many Requests' }));

    await expect(performRefreshDetailed()).resolves.toEqual({ kind: 'unreachable' });
    expect(tokenStore.get()).toBe('maybe-still-valid');
    expect(lost).toHaveBeenCalledWith('network');
    expect(lost).not.toHaveBeenCalledWith('expired');
  });

  it('recovers when the retry after a 502 reaches the API', async () => {
    const lost = vi.fn();
    onSessionLost(lost);
    fetchMock
      .mockResolvedValueOnce(json(502, { statusCode: 502, message: 'upstream unreachable' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'access-2', user: DEMO_USER }));

    const result = await performRefresh();

    expect(result).toEqual({ accessToken: 'access-2', user: DEMO_USER });
    expect(tokenStore.get()).toBe('access-2');
    expect(lost).not.toHaveBeenCalled();
  });

  it('performs a single fetch for concurrent callers', async () => {
    fetchMock.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
      return json(200, { accessToken: 'access-2', user: DEMO_USER });
    });

    const [a, b, c] = await Promise.all([performRefresh(), performRefresh(), performRefresh()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a?.accessToken).toBe('access-2');
    expect(b?.accessToken).toBe('access-2');
    expect(c?.accessToken).toBe('access-2');
  });

  it('a broken listener never breaks the refresh', async () => {
    const good = vi.fn();
    onSessionLost(() => {
      throw new Error('listener exploded');
    });
    onSessionLost(good);
    fetchMock.mockResolvedValue(json(401, {}));

    await expect(performRefresh()).resolves.toBeNull();
    expect(good).toHaveBeenCalledWith('expired');
  });
});

describe('refreshAccessToken', () => {
  it('returns the fresh token string for the API client', async () => {
    fetchMock.mockResolvedValue(json(200, { accessToken: 'access-3', user: DEMO_USER }));
    await expect(refreshAccessToken()).resolves.toBe('access-3');
  });

  it('returns null when there is no session', async () => {
    fetchMock.mockResolvedValue(json(401, {}));
    await expect(refreshAccessToken()).resolves.toBeNull();
  });
});
