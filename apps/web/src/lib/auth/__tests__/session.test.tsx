/**
 * lib/auth/session.tsx — session-store transitions.
 *
 * Renders the real `SessionProvider` inside a QueryClientProvider and drives it
 * through: silent restore on mount (loading → authenticated / unauthenticated),
 * login success, login failure with per-field errors, logout, and adoption of
 * an updated user object.
 */
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider, useSession } from '../session';
import { tokenStore } from '@/lib/api/tokenStore';
import type { User } from '@/lib/api/types';

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const DEMO_USER = {
  id: 'u1',
  email: 'admin@northfield.test',
  role: 'ADMIN',
  firstName: 'Elena',
  lastName: 'Marsh',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const fetchMock = vi.fn();

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    );
  };
}

function renderSession() {
  return renderHook(() => useSession(), { wrapper: createWrapper() });
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  tokenStore.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe('silent restore on mount', () => {
  it('goes loading → authenticated when the refresh cookie is valid', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      expect(String(input)).toBe('/api/auth/refresh');
      return json(200, { accessToken: 'access-1', user: DEMO_USER });
    });

    const { result } = renderSession();
    expect(result.current.status).toBe('loading');

    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.initialised).toBe(true);
    expect(result.current.user).toMatchObject({ id: 'u1', role: 'ADMIN' });
    expect(result.current.accessToken).toBe('access-1');
    expect(tokenStore.get()).toBe('access-1');
  });

  it('goes loading → unauthenticated when there is no session', async () => {
    fetchMock.mockResolvedValue(json(401, { statusCode: 401, message: 'No active session.' }));

    const { result } = renderSession();

    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
    expect(result.current.initialised).toBe(true);
    expect(result.current.user).toBeNull();
    expect(tokenStore.get()).toBeNull();
  });
});

describe('login', () => {
  it('adopts the user and stores the access token on success', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(401, {});
      if (url === '/api/auth/login') {
        return json(200, { user: DEMO_USER, accessToken: 'access-2' });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.initialised).toBe(true));

    let outcome: Awaited<ReturnType<typeof result.current.login>> | undefined;
    await act(async () => {
      outcome = await result.current.login({ email: 'admin@northfield.test', password: 'Admin!2345' });
    });

    expect(outcome?.ok).toBe(true);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user?.email).toBe('admin@northfield.test');
    expect(tokenStore.get()).toBe('access-2');
  });

  it('surfaces per-field errors on a rejected login without changing status', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(401, {});
      return json(422, {
        statusCode: 422,
        message: 'Invalid credentials',
        details: [{ property: 'password', constraints: { wrong: 'Wrong password' } }],
      });
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.initialised).toBe(true));

    let outcome: Awaited<ReturnType<typeof result.current.login>> | undefined;
    await act(async () => {
      outcome = await result.current.login({ email: 'admin@northfield.test', password: 'bad' });
    });

    expect(outcome?.ok).toBe(false);
    expect(outcome?.status).toBe(422);
    expect(outcome?.fieldErrors.password).toBe('Wrong password');
    expect(result.current.status).toBe('unauthenticated');
  });

  it('returns a friendly message when the network is unreachable', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(401, {});
      throw new TypeError('Failed to fetch');
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.initialised).toBe(true));

    let outcome: Awaited<ReturnType<typeof result.current.login>> | undefined;
    await act(async () => {
      outcome = await result.current.login({ email: 'admin@northfield.test', password: 'x' });
    });

    expect(outcome?.ok).toBe(false);
    expect(outcome?.status).toBe(0);
    expect(outcome?.message).toMatch(/Cannot reach CampusDesk/);
  });
});

describe('signup', () => {
  it('adopts the first administrator on success', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(401, {});
      if (url === '/api/auth/signup') return json(201, { user: DEMO_USER, accessToken: 'access-3' });
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.initialised).toBe(true));

    await act(async () => {
      await result.current.signup({
        institutionName: 'Northfield University',
        adminEmail: 'admin@northfield.test',
        password: 'Admin!2345',
        fullName: 'Elena Marsh',
      });
    });

    expect(result.current.status).toBe('authenticated');
    expect(tokenStore.get()).toBe('access-3');
  });
});

describe('logout', () => {
  it('clears the user, the token store and the query cache even when the server is unreachable', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(200, { accessToken: 'access-1', user: DEMO_USER });
      if (url === '/api/auth/logout') throw new TypeError('Failed to fetch');
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(tokenStore.get()).toBeNull();
  });
});

describe('setUser', () => {
  it('adopts an updated user object (e.g. after PATCH /auth/me)', async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url === '/api/auth/refresh') return json(200, { accessToken: 'access-1', user: DEMO_USER });
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { result } = renderSession();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    act(() => {
      result.current.setUser({ ...DEMO_USER, firstName: 'Elena-Maria' } as User);
    });

    expect(result.current.user?.firstName).toBe('Elena-Maria');
    expect(result.current.status).toBe('authenticated');

    act(() => {
      result.current.setUser(null);
    });
    expect(result.current.user).toBeNull();
  });
});
