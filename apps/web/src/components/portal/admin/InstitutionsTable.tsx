'use client';

/**
 * /app/admin — institutions (SUPER_ADMIN only).
 *
 * Cross-tenant directory with search, an active filter, pagination, creation
 * via `InstitutionForm`, and suspend/reactivate with `toastUndo` (inside
 * `useToggleInstitutionActive`). Per-institution user/ticket counts are shown
 * when — and only when — the API exposes them on the row (`_count`), since
 * CONTRACT §3 does not promise them.
 */
import * as React from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  Input,
  Pagination,
  Select,
  Switch,
  type Column,
} from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { ErrorBlock } from '@/components/portal/State';
import { isPlatformRole } from '@/lib/portal/nav';
import { useInstitutions, useToggleInstitutionActive } from '@/lib/api/hooks';
import { formatDate } from '@/lib/format';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { RoleGate } from './RoleGate';
import { InstitutionForm } from './InstitutionForm';
import type { Institution } from '@/lib/api/types';

/** The list endpoint may enrich rows with counts; tolerate their absence. */
type InstitutionRow = Institution & { _count?: { users?: number; tickets?: number } };

const PAGE_SIZE = 20;

export function InstitutionsTable() {
  return (
    <RoleGate
      allow={isPlatformRole}
      guidance="The institutions directory is reserved for the platform owner. Institution administrators manage their own desk under Settings."
    >
      <InstitutionsScreen />
    </RoleGate>
  );
}

function InstitutionsScreen() {
  const [search, setSearch] = React.useState('');
  const [activeFilter, setActiveFilter] = React.useState<'active' | 'suspended' | ''>('');
  const [page, setPage] = React.useState(1);
  const [createOpen, setCreateOpen] = React.useState(false);

  const debouncedSearch = useDebouncedValue(search, 300);
  React.useEffect(() => setPage(1), [debouncedSearch, activeFilter]);

  const institutions = useInstitutions({
    search: debouncedSearch || undefined,
    isActive: activeFilter === '' ? undefined : activeFilter === 'active',
    page,
    pageSize: PAGE_SIZE,
  });
  const toggleActive = useToggleInstitutionActive();

  const rows = institutions.data?.data ?? [];
  const meta = institutions.data?.meta;
  const filtersActive = Boolean(debouncedSearch || activeFilter);

  const columns: Column<InstitutionRow>[] = [
    {
      key: 'name',
      header: 'Institution',
      className: 'min-w-[13rem]',
      render: (institution) => (
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium text-ink">{institution.name}</span>
            {!institution.isActive && (
              <Badge tone="danger" size="sm">
                Suspended
              </Badge>
            )}
          </span>
          <span className="mt-0.5 block truncate font-mono text-2xs text-muted">/{institution.slug}</span>
        </span>
      ),
    },
    {
      key: 'plan',
      header: 'Plan',
      className: 'hidden sm:table-cell',
      render: (institution) => (
        <Badge tone="brand" size="sm">
          {institution.plan}
        </Badge>
      ),
    },
    {
      key: 'country',
      header: 'Country',
      className: 'hidden md:table-cell',
      render: (institution) => <span className="text-sm text-ink-soft">{institution.country || '—'}</span>,
    },
    {
      key: 'counts',
      header: 'People / tickets',
      className: 'hidden lg:table-cell',
      render: (institution) =>
        institution._count ? (
          <span className="text-sm tabular-nums text-muted">
            {institution._count.users ?? 0} / {institution._count.tickets ?? 0}
          </span>
        ) : (
          <span className="text-sm text-muted">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      className: 'hidden lg:table-cell',
      render: (institution) => <span className="text-sm tabular-nums text-muted">{formatDate(institution.createdAt)}</span>,
    },
    {
      key: 'isActive',
      header: 'Accepting sign-ins',
      render: (institution) => (
        <Switch
          checked={institution.isActive}
          disabled={toggleActive.isPending}
          onChange={(next) => toggleActive.mutate({ id: institution.id, isActive: next })}
          label={`${institution.isActive ? 'Suspend' : 'Reactivate'} ${institution.name}`}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Institutions"
        description="Every tenant on the platform. Suspending an institution blocks its sign-ins immediately; its data is untouched and one undo brings it back."
        actions={
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden />
            Create institution
          </Button>
        }
      />

      <div className="cd-card overflow-hidden">
        <div className="grid gap-2.5 border-b border-line px-4 py-3 sm:grid-cols-2">
          <Input
            aria-label="Search institutions by name or slug"
            type="search"
            placeholder="Search institutions…"
            value={search}
            leading={<Search aria-hidden />}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            aria-label="Filter by institution status"
            value={activeFilter}
            placeholder="Active and suspended"
            onChange={(event) => setActiveFilter(event.target.value as 'active' | 'suspended' | '')}
          >
            <option value="active">Active only</option>
            <option value="suspended">Suspended only</option>
          </Select>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {institutions.isFetching
            ? 'Loading institutions…'
            : meta
              ? `${meta.total} institutions, page ${meta.page} of ${Math.max(1, meta.totalPages)}.`
              : ''}
        </p>

        {institutions.isError ? (
          <ErrorBlock error={institutions.error} onRetry={() => void institutions.refetch()} />
        ) : (
          <>
            <DataTable
              caption="Institutions on the platform"
              columns={columns}
              rows={rows}
              rowKey={(institution) => institution.id}
              loading={institutions.isPending}
              skeletonRows={6}
              empty={
                filtersActive ? (
                  <EmptyState
                    icon={<Search />}
                    title="No institutions match"
                    message="Try a different name or slug, or clear the filters."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSearch('');
                          setActiveFilter('');
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={<Building2 />}
                    title="No institutions yet"
                    message="Create the first tenant — its administrator signs in with the temporary password you set and can build out departments and categories from there."
                    action={
                      <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                        Create institution
                      </Button>
                    }
                  />
                )
              }
            />
            {meta && meta.total > 0 && (
              <Pagination
                page={meta.page}
                pageSize={meta.pageSize}
                total={meta.total}
                onChange={setPage}
                className="border-t border-line"
              />
            )}
          </>
        )}
      </div>

      <InstitutionForm open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
