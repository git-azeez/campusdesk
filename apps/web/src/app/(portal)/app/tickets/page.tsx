'use client';

/**
 * `/app/tickets` — the queue.
 *
 * `DataTable` (UI kit) + status `Tabs` with live counts (`useStatusCounts`),
 * debounced search, filters, API-driven sort, pagination from `meta`, a
 * multi-select bulk bar (desk only) and a row-click detail `Drawer`.
 *
 * Role gating is via `isDeskRole(session.user.role)`: students get `scope=mine`,
 * no selection column, no assignee filter and no bulk bar. `/`, `n` and `?` are
 * already registered by `PortalShell`; `Esc` is owned by the `Drawer`.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Plus, SearchX, Ticket as TicketIcon } from 'lucide-react';
import { Button, EmptyState, Pagination, SegmentedControl, Tabs, toastSuccess, type SortValue } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { ErrorBlock } from '@/components/portal/State';
import { useSession } from '@/lib/auth/session';
import { isDeskRole } from '@/lib/portal/nav';
import { useDebouncedValue } from '@/lib/portal/hooks';
import {
  useAssignableUsers,
  useCategories,
  useDepartments,
  useStatusCounts,
  useTickets,
  useUpdateTicket,
} from '@/lib/api/hooks';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/format';
import type { Ticket, TicketStatus } from '@/lib/api/types';
import type { UpdateTicketInput } from '@/lib/api/resources';
import {
  DEFAULT_TICKET_FILTERS,
  clearFilters,
  filtersToCountParams,
  filtersToParams,
  hasActiveFilters,
  withPageReset,
  type StatusFilter,
  type TicketFilterState,
} from '@/components/portal/tickets/filters';
import { isAllSelected, selectionReducer } from '@/components/portal/tickets/selection';
import { TicketTable } from '@/components/portal/tickets/TicketTable';
import { TicketFilters } from '@/components/portal/tickets/TicketFilters';
import { TicketDrawer } from '@/components/portal/tickets/TicketDrawer';
import { BulkActionBar } from '@/components/portal/tickets/BulkActionBar';

export default function TicketsPage() {
  const router = useRouter();
  const { user } = useSession();
  const desk = isDeskRole(user?.role);

  // Students are forced to their own tickets (CONTRACT §3); the scope toggle is
  // a desk-only affordance.
  const [scope, setScope] = React.useState<'mine' | 'all'>('all');
  const effectiveScope: 'mine' | 'all' = desk ? scope : 'mine';

  const [filters, setFilters] = React.useState<TicketFilterState>(DEFAULT_TICKET_FILTERS);
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [selection, dispatchSelection] = React.useReducer(selectionReducer, [] as string[]);
  const [drawerId, setDrawerId] = React.useState<string | null>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  // The debounced search feeds the query; keep the controlled input separate so
  // typing never stalls on the network.
  const activeFilters = React.useMemo<TicketFilterState>(
    () => ({ ...filters, search: debouncedSearch }),
    [filters, debouncedSearch],
  );

  const params = React.useMemo(() => filtersToParams(activeFilters, effectiveScope), [activeFilters, effectiveScope]);
  const countParams = React.useMemo(() => filtersToCountParams(activeFilters, effectiveScope), [activeFilters, effectiveScope]);

  const tickets = useTickets(params);
  const counts = useStatusCounts(countParams);
  const categories = useCategories();
  const departments = useDepartments();
  const assignable = useAssignableUsers(desk);
  const update = useUpdateTicket();

  const rows = tickets.data?.data ?? [];
  const meta = tickets.data?.meta;
  const pageIds = rows.map((ticket) => ticket.id);

  // Any filter/tab/scope change resets to page 1 so we never strand on an empty
  // page number after the result set shrinks.
  const patchFilters = React.useCallback((patch: Partial<TicketFilterState>) => {
    setFilters((prev) => withPageReset(prev, patch));
  }, []);

  const onSearchChange = React.useCallback((next: string) => {
    setSearchInput(next);
    setFilters((prev) => ({ ...prev, page: 1 }));
  }, []);

  const onClear = React.useCallback(() => {
    setFilters((prev) => clearFilters(prev));
    setSearchInput('');
  }, []);

  const onSortChange = React.useCallback((next: SortValue) => patchFilters({ sort: next }), [patchFilters]);

  const activeFilterCount =
    (activeFilters.priority ? 1 : 0) +
    (activeFilters.categoryId ? 1 : 0) +
    (activeFilters.departmentId ? 1 : 0) +
    (activeFilters.assignedToId ? 1 : 0) +
    (activeFilters.search.trim() ? 1 : 0);

  // ---------------------------------------------------------- bulk actions --
  const [bulkPending, setBulkPending] = React.useState(false);

  const runBulk = React.useCallback(
    async (makePatch: (ticket: Ticket | undefined) => UpdateTicketInput, verb: string) => {
      if (selection.length === 0) return;
      setBulkPending(true);
      const results = await Promise.allSettled(
        selection.map((id) => {
          const ticket = rows.find((row) => row.id === id);
          return update.mutateAsync({ id, patch: makePatch(ticket), successMessage: null });
        }),
      );
      setBulkPending(false);
      const ok = results.filter((result) => result.status === 'fulfilled').length;
      if (ok > 0) {
        toastSuccess(`${verb} ${ok} ticket${ok === 1 ? '' : 's'}`, ok < selection.length ? `${selection.length - ok} could not be updated.` : undefined);
      }
      dispatchSelection({ type: 'clear' });
    },
    [selection, rows, update],
  );

  const tabItems = React.useMemo(
    () => [
      { value: 'ALL' as StatusFilter, label: 'All', count: counts.data?.ALL },
      ...STATUS_ORDER.map((status) => ({
        value: status as StatusFilter,
        label: STATUS_LABEL[status],
        count: counts.data?.[status],
      })),
    ],
    [counts.data],
  );

  const empty = tickets.error ? undefined : (
    <EmptyState
      icon={hasActiveFilters(activeFilters) || activeFilters.status !== 'ALL' ? <SearchX /> : <TicketIcon />}
      title={
        hasActiveFilters(activeFilters) || activeFilters.status !== 'ALL'
          ? 'No tickets match these filters'
          : desk
            ? 'The queue is empty'
            : 'You have not raised any tickets'
      }
      message={
        hasActiveFilters(activeFilters) || activeFilters.status !== 'ALL'
          ? 'Try widening the status tab or clearing a filter or two.'
          : desk
            ? 'Nothing to triage right now — enjoy the quiet, or clear the unassigned queue on the dashboard.'
            : 'When something comes up about exams, fees, accommodation or IT, raise a ticket and the desk will pick it up.'
      }
      action={
        hasActiveFilters(activeFilters) || activeFilters.status !== 'ALL' ? (
          <Button variant="outline" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => router.push('/app/tickets/new')}>
            <Plus aria-hidden />
            Raise a ticket
          </Button>
        )
      }
    />
  );

  if (!user) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tickets"
        description={
          desk
            ? 'Triage, assign and resolve against SLAs. Start with breaches and the unassigned queue.'
            : 'Every ticket you have raised, and the desk’s replies.'
        }
        actions={
          <Button variant="primary" onClick={() => router.push('/app/tickets/new')}>
            <Plus aria-hidden />
            Raise a ticket
          </Button>
        }
      />

      {desk && (
        <SegmentedControl<'mine' | 'all'>
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: 'All tickets' },
            { value: 'mine', label: 'Assigned to me' },
          ]}
          className="mb-1"
        />
      )}

      <Tabs
        items={tabItems}
        value={filters.status}
        onChange={(next) => patchFilters({ status: next as StatusFilter })}
      />

      <TicketFilters
        search={searchInput}
        onSearchChange={onSearchChange}
        priority={filters.priority}
        onPriorityChange={(next) => patchFilters({ priority: next })}
        categoryId={filters.categoryId}
        onCategoryChange={(next) => patchFilters({ categoryId: next })}
        departmentId={filters.departmentId}
        onDepartmentChange={(next) => patchFilters({ departmentId: next })}
        assignedToId={filters.assignedToId}
        onAssignedToChange={(next) => patchFilters({ assignedToId: next })}
        categories={categories.data ?? []}
        departments={departments.data ?? []}
        users={assignable.data?.data ?? []}
        showAssignee={desk}
        activeCount={activeFilterCount}
        onClear={onClear}
        searchRef={searchRef}
      />

      {tickets.error ? (
        <ErrorBlock error={tickets.error} onRetry={() => void tickets.refetch()} />
      ) : (
        <>
          <TicketTable
            rows={rows}
            loading={tickets.isLoading}
            sort={filters.sort}
            onSortChange={onSortChange}
            onRowClick={(ticket) => setDrawerId(ticket.id)}
            selectable={desk}
            selected={selection}
            allSelected={isAllSelected(selection, pageIds)}
            onToggleRow={(id) => dispatchSelection({ type: 'toggle', id })}
            onToggleAll={() => dispatchSelection({ type: 'toggleAll', ids: pageIds })}
            empty={empty}
            selectedKey={drawerId}
          />

          {meta && meta.total > 0 && (
            <Pagination
              page={meta.page}
              pageSize={meta.pageSize}
              total={meta.total}
              onChange={(next) => setFilters((prev) => ({ ...prev, page: next }))}
            />
          )}
        </>
      )}

      {desk && (
        <BulkActionBar
          count={selection.length}
          users={assignable.data?.data ?? []}
          busy={bulkPending || update.isPending}
          onClear={() => dispatchSelection({ type: 'clear' })}
          onSetStatus={(status: TicketStatus) => void runBulk(() => ({ status }), 'Updated status on')}
          onAssign={(userId: string) => void runBulk(() => ({ assignedToId: userId }), 'Assigned')}
          onAssignToMe={() => void runBulk((ticket) => ({ assignedToId: user.id, ...(ticket?.status === 'OPEN' ? { status: 'IN_PROGRESS' as TicketStatus } : {}) }), 'Claimed')}
        />
      )}

      <TicketDrawer ticketId={drawerId} onClose={() => setDrawerId(null)} />

      {/* Announces result-count changes to assistive tech without a flash. */}
      <p className="sr-only" role="status" aria-live="polite">
        {tickets.isFetching ? 'Loading tickets' : meta ? `${meta.total} tickets` : ''}
      </p>
    </div>
  );
}
