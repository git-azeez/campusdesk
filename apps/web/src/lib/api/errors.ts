/**
 * Typed API errors.
 *
 * The Nest API returns `{ statusCode, error, message, details? }` (CONTRACT §2).
 * `message` may be a string or an array of strings (class-validator), and
 * `details` may carry per-field constraint violations in one of three shapes
 * depending on the validator the API used. Everything here is pure so it can be
 * unit-tested without a network.
 */
import type { ApiError as ApiErrorPayload } from './types';

/** `{ property, constraints }` — class-validator's ValidationError. */
interface ClassValidatorDetail {
  property?: string;
  constraints?: Record<string, string>;
  children?: ClassValidatorDetail[];
}

/** `{ path | field, message }` — zod / hand-rolled validators. */
interface FlatDetail {
  path?: string | (string | number)[];
  field?: string;
  property?: string;
  message?: string;
}

export type FieldErrors = Record<string, string>;

export interface ParsedApiError {
  status: number;
  error: string;
  message: string;
  details: unknown[];
  fieldErrors: FieldErrors;
}

function normaliseMessage(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    const parts = raw.map((m) => normaliseMessage(m)).filter(Boolean);
    return parts.length ? parts.join(' · ') : '';
  }
  if (raw && typeof raw === 'object' && 'message' in raw) {
    return normaliseMessage((raw as { message?: unknown }).message);
  }
  return '';
}

function joinPath(path: unknown): string {
  if (typeof path === 'string') return path;
  if (Array.isArray(path)) return path.map((p) => String(p)).join('.');
  return '';
}

/**
 * Walks a class-validator detail tree into `{ field: firstMessage }`.
 * Nested children are flattened to `parent.child` so a form can address them.
 */
function fromClassValidator(detail: ClassValidatorDetail, prefix = ''): FieldErrors {
  const out: FieldErrors = {};
  const key = [prefix, detail.property ?? ''].filter(Boolean).join('.');
  const constraints = detail.constraints;
  if (key && constraints) {
    const first = Object.values(constraints).find((v) => typeof v === 'string' && v.trim());
    if (first) out[key] = first;
  }
  for (const child of detail.children ?? []) {
    Object.assign(out, fromClassValidator(child, key));
  }
  return out;
}

/** Pure: turns any plausible `details` array into a field → message map. */
export function extractFieldErrors(details: unknown): FieldErrors {
  const out: FieldErrors = {};
  if (!Array.isArray(details)) return out;

  for (const entry of details) {
    if (!entry || typeof entry !== 'object') continue;
    const d = entry as ClassValidatorDetail & FlatDetail;

    if (d.constraints && typeof d.constraints === 'object') {
      Object.assign(out, fromClassValidator(d));
      continue;
    }
    const key = joinPath(d.path) || d.field || d.property || '';
    const message = normaliseMessage(d.message);
    if (key && message && !out[key]) out[key] = message;
  }
  return out;
}

/** Pure: normalises an arbitrary fetch payload into our error shape. */
export function parseApiError(status: number, body: unknown, fallback?: string): ParsedApiError {
  const record = (body && typeof body === 'object' ? body : {}) as Partial<ApiErrorPayload> & {
    message?: unknown;
    error?: unknown;
    details?: unknown;
  };

  const message =
    normaliseMessage(record.message) ||
    fallback ||
    defaultMessages[status] ||
    'Something went wrong. Please try again.';

  const details = Array.isArray(record.details) ? record.details : [];

  return {
    status,
    error: typeof record.error === 'string' && record.error ? record.error : defaultTitles[status] ?? 'Error',
    message,
    details,
    fieldErrors: extractFieldErrors(details),
  };
}

const defaultTitles: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

const defaultMessages: Record<number, string> = {
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'We could not find what you were looking for.',
  409: 'That record already exists.',
  422: 'Some of the details you entered were rejected.',
  429: 'Too many requests. Please wait a moment and try again.',
  503: 'The service desk is temporarily unreachable.',
};

export class ApiError extends Error {
  readonly status: number;
  readonly error: string;
  readonly details: unknown[];
  readonly fieldErrors: FieldErrors;

  constructor(parsed: ParsedApiError) {
    super(parsed.message);
    this.name = 'ApiError';
    this.status = parsed.status;
    this.error = parsed.error;
    this.details = parsed.details;
    this.fieldErrors = parsed.fieldErrors;
    // Restore the prototype chain when compiled down to ES5.
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  in(...statuses: number[]): boolean {
    return statuses.includes(this.status);
  }

  /** True for anything that is not a client mistake — safe to offer "retry". */
  get isTransient(): boolean {
    return this.status === 0 || this.status >= 500 || this.status === 429;
  }

  /** A short, user-presentable headline for a banner. */
  get headline(): string {
    if (this.status === 0) return 'Cannot reach the service desk';
    return this.error;
  }

  toJSON(): ApiErrorPayload {
    return {
      statusCode: this.status,
      error: this.error,
      message: this.message,
      details: this.details,
    };
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/**
 * Network-level failure (fetch threw). Carries `status: 0` so React Query's
 * retry rule ("never retry 4xx") still retries it, and the UI can show a
 * "server unreachable" message instead of a validation error.
 */
export function networkError(cause?: unknown): ApiError {
  const detail = cause instanceof Error ? cause.message : undefined;
  return new ApiError({
    status: 0,
    error: 'Network Error',
    message: detail
      ? `Could not reach the CampusDesk API (${detail}). Check that the service is running and try again.`
      : 'Could not reach the CampusDesk API. Check that the service is running and try again.',
    details: [],
    fieldErrors: {},
  });
}
