import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TICKET_FILTERS,
  clearFilters,
  filtersToCountParams,
  filtersToParams,
  hasActiveFilters,
  ticketSortParam,
  withPageReset,
  type TicketFilterState,
} from '../filters';

describe('filtersToParams', () => {
  it('maps defaults to a scope-only query with no stray filters', () => {
    const params = filtersToParams(DEFAULT_TICKET_FILTERS, 'mine');
    expect(params.scope).toBe('mine');
    expect(params.status).toBe(''); // ALL collapses to empty → dropped by buildUrl
    expect(params.priority).toBe('');
    expect(params.search).toBe('');
    expect(params.sort).toBe('-createdAt');
    expect(params.page).toBe(1);
    expect(params.pageSize).toBe(20);
  });

  it('turns a concrete status into the API value', () => {
    const params = filtersToParams({ ...DEFAULT_TICKET_FILTERS, status: 'IN_PROGRESS' }, 'all');
    expect(params.status).toBe('IN_PROGRESS');
    expect(params.scope).toBe('all');
  });

  it('trims search and clamps page to at least 1', () => {
    const params = filtersToParams(
      { ...DEFAULT_TICKET_FILTERS, search: '  fees  ', page: 0 },
      'all',
    );
    expect(params.search).toBe('fees');
    expect(params.page).toBe(1);
  });

  it('floors a fractional page', () => {
    const params = filtersToParams({ ...DEFAULT_TICKET_FILTERS, page: 3.7 }, 'all');
    expect(params.page).toBe(3);
  });

  it('drops a sort the API does not accept', () => {
    const params = filtersToParams({ ...DEFAULT_TICKET_FILTERS, sort: 'title' }, 'all');
    expect(params.sort).toBeNull();
  });
});

describe('ticketSortParam', () => {
  it('passes through every documented sort', () => {
    for (const sort of ['createdAt', '-createdAt', 'dueAt', '-dueAt', 'priority', '-priority']) {
      expect(ticketSortParam(sort)).toBe(sort);
    }
  });

  it('rejects anything else and null', () => {
    expect(ticketSortParam('nonsense')).toBeNull();
    expect(ticketSortParam(null)).toBeNull();
  });
});

describe('filtersToCountParams', () => {
  it('omits status, page, pageSize and sort so counts stay tab-agnostic', () => {
    const params = filtersToCountParams(
      { ...DEFAULT_TICKET_FILTERS, status: 'OPEN', page: 4, sort: 'dueAt' },
      'all',
    );
    expect(params).not.toHaveProperty('status');
    expect(params).not.toHaveProperty('page');
    expect(params).not.toHaveProperty('pageSize');
    expect(params).not.toHaveProperty('sort');
    expect(params.scope).toBe('all');
  });
});

describe('hasActiveFilters', () => {
  it('is false for defaults even on a non-ALL tab', () => {
    expect(hasActiveFilters({ ...DEFAULT_TICKET_FILTERS, status: 'OPEN' })).toBe(false);
  });

  it('is true when any narrowing filter is set', () => {
    expect(hasActiveFilters({ ...DEFAULT_TICKET_FILTERS, priority: 'HIGH' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_TICKET_FILTERS, search: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_TICKET_FILTERS, search: 'exam' })).toBe(true);
  });
});

describe('clearFilters / withPageReset', () => {
  it('clearFilters wipes narrowing but keeps status, sort and pageSize', () => {
    const dirty: TicketFilterState = {
      ...DEFAULT_TICKET_FILTERS,
      status: 'RESOLVED',
      priority: 'URGENT',
      categoryId: 'c1',
      search: 'x',
      page: 5,
    };
    const cleared = clearFilters(dirty);
    expect(cleared.priority).toBe('');
    expect(cleared.categoryId).toBe('');
    expect(cleared.search).toBe('');
    expect(cleared.page).toBe(1);
    expect(cleared.status).toBe('RESOLVED');
    expect(cleared.sort).toBe(dirty.sort);
  });

  it('withPageReset applies the patch and jumps back to page 1', () => {
    const next = withPageReset({ ...DEFAULT_TICKET_FILTERS, page: 7 }, { priority: 'LOW' });
    expect(next.priority).toBe('LOW');
    expect(next.page).toBe(1);
  });
});
