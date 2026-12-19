/**
 * Sorting helpers.
 *
 * `DataTable` emits `key` (ascending), `-key` (descending) or `null`, which is
 * exactly the shape CONTRACT §2 defines for `?sort=`. These helpers exist so a
 * column that the API does not accept can never be sent (a 400 on every page
 * load otherwise) and so each list declares its allowed sorts in one place.
 */
import type { SortValue } from '@/components/ui';

export const TICKET_SORTS = ['createdAt', '-createdAt', 'dueAt', '-dueAt', 'priority', '-priority'] as const;
export const USER_SORTS = ['createdAt', '-createdAt', 'lastName', '-lastName', 'email', '-email'] as const;
export const KB_SORTS = ['updatedAt', '-updatedAt', 'views', '-views', 'title', '-title'] as const;
export const ANNOUNCEMENT_SORTS = ['createdAt', '-createdAt', 'publishedAt', '-publishedAt'] as const;

/** Returns `raw` when the API accepts it, otherwise `null` (server default). */
export function normalizeSort(raw: SortValue, allowed: readonly string[]): string | null {
  if (!raw) return null;
  return (allowed as readonly string[]).includes(raw) ? raw : null;
}

/** Cycles a column through asc → desc → off, matching `DataTable`'s own logic. */
export function nextSort(current: SortValue, key: string): SortValue {
  if (current === key) return `-${key}`;
  if (current === `-${key}`) return null;
  return key;
}

export function isDescending(sort: SortValue): boolean {
  return Boolean(sort && sort.startsWith('-'));
}

/** Column key without the direction prefix — used for `aria-sort` and labels. */
export function sortField(sort: SortValue): string | null {
  if (!sort) return null;
  return sort.startsWith('-') ? sort.slice(1) : sort;
}

/** Readable description of the active sort for the sr-only live region. */
export function sortDescription(sort: SortValue, labels: Record<string, string> = {}): string {
  const field = sortField(sort);
  if (!field) return 'Default order';
  const name = labels[field] ?? field;
  return `Sorted by ${name}, ${isDescending(sort) ? 'descending' : 'ascending'}`;
}
