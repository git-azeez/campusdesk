/**
 * Typed fetch wrapper for the CampusDesk REST API (CONTRACT §2–§3).
 *
 * Responsibilities:
 *  - inject `Authorization: Bearer <accessToken>` from the in-memory store
 *  - `credentials: 'omit'` — the API must never see the refresh cookie
 *  - JSON encode/decode, `{ data, meta }` envelope unwrapping
 *  - on a 401 perform exactly ONE silent refresh and retry the original request,
 *    with every concurrent 401 queued behind that single in-flight refresh
 *  - throw a typed `ApiError` carrying `status` + per-field errors
 *
 * No `any` anywhere in this layer.
 */
import { ApiError, networkError, parseApiError } from './errors';
import { refreshAccessToken } from '@/lib/auth/refresh-token';
import { tokenStore } from './tokenStore';
import type { Paginated, PageMeta } from './types';

export const API_URL: string =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000/api/v1';

export type QueryValue = string | number | boolean | null | undefined | string[];
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Plain object → JSON. `FormData` is passed through untouched. */
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Skip the automatic 401 → refresh → retry dance. */
  skipAuthRetry?: boolean;
  /** Do not send an Authorization header even if a token exists. */
  anonymous?: boolean;
}

// ---------------------------------------------------------------- helpers ---

export function buildUrl(path: string, query?: QueryParams, base: string = API_URL): string {
  const url = new URL(path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (!value.length) continue;
        url.searchParams.set(key, value.join(','));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function isEnvelope(value: unknown): value is { data: unknown[]; meta: PageMeta } {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { data?: unknown; meta?: unknown };
  return Array.isArray(candidate.data) && !!candidate.meta && typeof candidate.meta === 'object';
}

function statusError(status: number, detail?: string): ApiError {
  return new ApiError(parseApiError(status, detail ? { message: detail } : null));
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType && !contentType.includes('json')) {
    // A proxy error page or an HTML 502 — surface the status, not the markup.
    throw statusError(res.status, text.slice(0, 200));
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw statusError(res.status, 'The API returned a malformed response.');
  }
}

// ------------------------------------------------------------ 401 refresh ---

type Refresher = () => Promise<string | null>;

let refresher: Refresher = refreshAccessToken;
let refreshInFlight: Promise<string | null> | null = null;

/**
 * Single-flight refresh. Every concurrent 401 awaits the same promise, so a page
 * that fires eight queries with an expired token performs exactly one rotation.
 */
function singleRefresh(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = refresher().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/** Test seam: swap the refresher, or pass `null` to restore the default. */
export function setTokenRefresher(next: Refresher | null): void {
  refresher = next ?? refreshAccessToken;
  refreshInFlight = null;
}

// ----------------------------------------------------------------- request ---

async function send(url: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined && options.body !== null && !isForm) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  if (token && !options.anonymous && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(url, {
    method: options.method ?? 'GET',
    headers,
    // The access token is the only credential the API should ever see.
    credentials: 'omit',
    cache: 'no-store',
    body:
      options.body === undefined || options.body === null
        ? undefined
        : isForm
          ? (options.body as FormData)
          : JSON.stringify(options.body),
    signal: options.signal,
  });
}

async function rawRequest(path: string, options: RequestOptions): Promise<Response> {
  const url = buildUrl(path, options.query);
  let res: Response;

  try {
    res = await send(url, options, tokenStore.get());
  } catch (cause) {
    if (options.signal?.aborted) throw cause;
    throw networkError(cause);
  }

  if (res.status === 401 && !options.skipAuthRetry && !options.anonymous) {
    const token = await singleRefresh();
    if (token) {
      try {
        res = await send(url, { ...options, skipAuthRetry: true }, token);
      } catch (cause) {
        if (options.signal?.aborted) throw cause;
        throw networkError(cause);
      }
    }
  }
  return res;
}

/** GET/POST/PATCH/DELETE returning a resource object (or `null` for 204). */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await rawRequest(path, options);
  if (!res.ok) throw new ApiError(parseApiError(res.status, await safeBody(res)));
  return (await readBody(res)) as T;
}

/** For endpoints documented as `204` — never throws on an empty body. */
export async function apiVoid(path: string, options: RequestOptions = {}): Promise<void> {
  const res = await rawRequest(path, options);
  if (!res.ok) throw new ApiError(parseApiError(res.status, await safeBody(res)));
  await res.text().catch(() => '');
}

async function safeBody(res: Response): Promise<unknown> {
  try {
    return await readBody(res);
  } catch {
    // If the error payload itself is unparseable we still want the status.
    return null;
  }
}

/** List endpoint → always resolves to `{ data, meta }`, tolerating bare arrays. */
export async function apiList<T>(path: string, options: RequestOptions = {}): Promise<Paginated<T>> {
  const body = await apiRequest<unknown>(path, options);

  if (isEnvelope(body)) return { data: body.data as T[], meta: body.meta };
  if (Array.isArray(body)) {
    return {
      data: body as T[],
      meta: { total: body.length, page: 1, pageSize: Math.max(body.length, 1), totalPages: 1 },
    };
  }
  return { data: [], meta: { total: 0, page: 1, pageSize: 20, totalPages: 0 } };
}

/** Multipart upload (ticket attachments, CONTRACT §3 `/tickets/:id/attachments`). */
export async function apiUpload<T>(path: string, file: File, fieldName = 'file'): Promise<T> {
  const form = new FormData();
  form.append(fieldName, file);
  return apiRequest<T>(path, { method: 'POST', body: form });
}

export { ApiError, networkError, parseApiError };
