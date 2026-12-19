/**
 * Filter-state → API query-param mapping for the ticket queue.
 *
 * Pure so it can be unit-tested without React or a network, and so the queue
 * page, the status-count query and the drawer can never disagree about what
 * `?sort=` or `?status=` means (CONTRACT §3).
 */
import type { SortValue } from '@/components/ui';
import { TICKET_SORTS, normalizeSort } from '@/lib/portal/sorting';
import type { TicketListParams, TicketSort } from '@/lib/api/resources';
import type { TicketPriority, TicketStatus } from '@/lib/api/types';

export type StatusFilter = TicketStatus | 'ALL';

export interface TicketFilterState {
  status: StatusFilter;
  priority: TicketPriority | '';
  categoryId: string;
  departmentId: string;
  assignedToId: string;
  search: string;
  sort: SortValue;
  page: number;
  pageSize: number;
}

export const DEFAULT_TICKET_FILTERS: TicketFilterState = {
  status: 'ALL',
  priority: '',
  categoryId: '',
  departmentId: '',
  assignedToId: '',
  search: '',
  sort: '-createdAt',
  page: 1,
  pageSize: 20,
};

/** DataTable key → the exact strings the API accepts (never sends a 400). */
export function ticketSortParam(sort: SortValue): TicketSort | null {
  return normalizeSort(sort, TICKET_SORTS) as TicketSort | null;
}

export function filtersToParams(filters: TicketFilterState, scope: 'mine' | 'all'): TicketListParams {
  return {
    scope,
    status: filters.status === 'ALL' ? '' : filters.status,
    priority: filters.priority,
    categoryId: filters.categoryId,
    departmentId: filters.departmentId,
    assignedToId: filters.assignedToId,
    search: filters.search.trim(),
    sort: ticketSortParam(filters.sort),
    page: Math.max(1, Math.floor(filters.page)),
    pageSize: filters.pageSize,
  };
}

/** Same filters minus the parts `useStatusCounts` does not accept. */
export function filtersToCountParams(
  filters: TicketFilterState,
  scope: 'mine' | 'all',
): Omit<TicketListParams, 'status' | 'page' | 'pageSize' | 'sort'> {
  return {
    scope,
    priority: filters.priority,
    categoryId: filters.categoryId,
    departmentId: filters.departmentId,
    assignedToId: filters.assignedToId,
    search: filters.search.trim(),
  };
}

/** True when anything beyond the status tab narrows the queue. */
export function hasActiveFilters(filters: TicketFilterState): boolean {
  return Boolean(
    filters.priority ||
      filters.categoryId ||
      filters.departmentId ||
      filters.assignedToId ||
      filters.search.trim(),
  );
}

export function clearFilters(filters: TicketFilterState): TicketFilterState {
  return {
    ...filters,
    priority: '',
    categoryId: '',
    departmentId: '',
    assignedToId: '',
    search: '',
    page: 1,
  };
}

/** Any filter change invalidates the current page — always jump back to 1. */
export function withPageReset<T extends Partial<TicketFilterState>>(filters: TicketFilterState, patch: T): TicketFilterState {
  return { ...filters, ...patch, page: 1 };
}
