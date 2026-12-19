/**
 * client.ts — the 401 → refresh → retry wrapper (CONTRACT §2).
 *
 * `fetch` is mocked; nothing here touches the network. The concurrency test
 * deliberately exercises the DEFAULT refresher (refreshAccessToken →
 * performRefresh → `POST /api/auth/refresh`) so the single-flight behaviour is
 * proven across the real module wiring, not just the test seam.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiList, apiRequest, buildUrl, setTokenRefresher } from '../client';
import { tokenStore } from '../tokenStore';

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function auth(init: unknown): string | null {
  const headers = (init as RequestInit | undefined)?.headers as Headers | undefined;
  return headers?.get('authorization') ?? null;
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  tokenStore.clear();
  setTokenRefresher(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setTokenRefresher(null);
  tokenStore.clear();
});

describe('buildUrl', () => {
  it('skips empty, null and undefined query values and joins arrays', () => {
    const url = buildUrl('/users', { search: '', role: null, isActive: false, page: 2, tags: ['a', 'b'], skip: undefined });
    expect(url).toContain('/users?');
    expect(url).toContain('isActive=false');
    expect(url).toContain('page=2');
    expect(url).toContain('tags=a%2Cb');
    expect(url).not.toContain('search');
    expect(url).not.toContain('role');
    expect(url).not.toContain('skip');
  });
});

describe('401 → refresh → retry', () => {
  it('refreshes exactly once and retries the original request with the new token', async () => {
    tokenStore.set('stale');
    const refresher = vi.fn(async () => {
      tokenStore.set('fresh');
      return 'fresh';
    });
    setTokenRefresher(refresher);

    fetchMock
      .mockResolvedValueOnce(json(401, { statusCode: 401, message: 'Token expired' }))
      .mockResolvedValueOnce(json(200, { id: 'u1' }));

    const result = await apiRequest<{ id: string }>('/users/u1');

    expect(result.id).toBe('u1');
    expect(refresher).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [firstUrl, firstInit] = fetchMock.mock.calls[0];
    expect(String(firstUrl)).toContain('/users/u1');
    expect(auth(firstInit)).toBe('Bearer stale');

    const [retryUrl, retryInit] = fetchMock.mock.calls[1];
    expect(String(retryUrl)).toContain('/users/u1');
    expect(auth(retryInit)).toBe('Bearer fresh');
    // The refresh cookie must never reach the API.
    expect((retryInit as RequestInit).credentials).toBe('omit');
  });

  it('queues concurrent 401s behind a single in-flight refresh (one POST /api/auth/refresh)', async () => {
    tokenStore.set('expired');

    fetchMock.mockImplementation(async (input: unknown, init?: unknown) => {
      const url = String(input);
      if (url.includes('/api/auth/refresh')) {
        // Latency so the other requests pile up behind this one.
        await new Promise((resolve) => setTimeout(resolve, 20));
        return json(200, { accessToken: 'rotated', user: { id: 'u1' } });
      }
      if (auth(init) === 'Bearer rotated') return json(200, { ok: url });
      return json(401, { statusCode: 401, message: 'Token expired' });
    });

    const results = await Promise.all([
      apiRequest<{ ok: string }>('/a'),
      apiRequest<{ ok: string }>('/b'),
      apiRequest<{ ok: string }>('/c'),
    ]);

    const refreshCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
    expect(results).toHaveLength(3);
    for (const result of results) expect(result.ok).toBeTruthy();
    // 3 original + 1 refresh + 3 retries.
    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(tokenStore.get()).toBe('rotated');
  });

  it('surfaces a second 401 after refresh instead of looping', async () => {
    tokenStore.set('stale');
    setTokenRefresher(async () => 'fresh');
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, message: 'Still not allowed' }));

    const error = await apiRequest('/locked').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe('Still not allowed');
    // Original + exactly one retry; the retry must not refresh again.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry at all when the refresh yields no token', async () => {
    tokenStore.set('stale');
    setTokenRefresher(async () => null);
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, message: 'Token expired' }));

    await expect(apiRequest('/locked')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('non-401 errors never retry', () => {
  it.each([400, 403, 404, 422])('a %i response is thrown once, without refreshing', async (status) => {
    const refresher = vi.fn(async () => 'fresh');
    setTokenRefresher(refresher);
    fetchMock.mockResolvedValue(json(status, { statusCode: status, message: `status ${status}` }));

    const error = await apiRequest('/thing', { method: 'POST', body: { a: 1 } }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(status);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refresher).not.toHaveBeenCalled();
  });

  it('wraps a network failure as ApiError with status 0 (retryable)', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await apiRequest('/thing').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect((error as ApiError).isTransient).toBe(true);
  });
});

describe('{data, meta} envelope', () => {
  it('unwraps the standard list envelope', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, {
        data: [{ id: '1' }, { id: '2' }],
        meta: { total: 42, page: 2, pageSize: 2, totalPages: 21 },
      }),
    );

    const page = await apiList<{ id: string }>('/tickets');

    expect(page.data.map((row) => row.id)).toEqual(['1', '2']);
    expect(page.meta).toEqual({ total: 42, page: 2, pageSize: 2, totalPages: 21 });
  });

  it('tolerates a bare array by synthesising meta', async () => {
    fetchMock.mockResolvedValueOnce(json(200, [{ id: 'c1' }]));

    const page = await apiList<{ id: string }>('/categories');

    expect(page.data).toHaveLength(1);
    expect(page.meta).toMatchObject({ total: 1, page: 1, totalPages: 1 });
  });

  it('falls back to an empty page for an unexpected shape', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { unexpected: true }));

    const page = await apiList('/whatever');

    expect(page.data).toEqual([]);
    expect(page.meta.total).toBe(0);
  });
});

describe('ApiError payload', () => {
  it('carries status, the server message, details and extracted field errors', async () => {
    fetchMock.mockResolvedValueOnce(
      json(422, {
        statusCode: 422,
        error: 'Unprocessable Entity',
        message: 'Validation failed',
        details: [
          { property: 'email', constraints: { isEmail: 'email must be an email' } },
          { property: 'password', constraints: { minLength: 'password must be longer than 8 characters' } },
        ],
      }),
    );

    const error = await apiRequest('/users', { method: 'POST', body: {} }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.error).toBe('Unprocessable Entity');
    expect(apiError.message).toBe('Validation failed');
    expect(apiError.details).toHaveLength(2);
    expect(apiError.fieldErrors).toEqual({
      email: 'email must be an email',
      password: 'password must be longer than 8 characters',
    });
    expect(apiError.toJSON()).toMatchObject({ statusCode: 422, error: 'Unprocessable Entity', message: 'Validation failed' });
    expect(apiError.isTransient).toBe(false);
  });

  it('falls back to a default message when the body carries none', async () => {
    fetchMock.mockResolvedValueOnce(json(403, {}));

    const error = await apiRequest('/forbidden').catch((caught: unknown) => caught);

    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe('You do not have permission to do that.');
  });

  it('handles a 204 with no body', async () => {
    tokenStore.set('valid');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(apiRequest('/notifications/1/read', { method: 'POST' })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
