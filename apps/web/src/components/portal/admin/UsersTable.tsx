'use client';

/**
 * /app/users — the people directory (ADMIN and SUPER_ADMIN).
 *
 * Search, role / department / active filters, server-side pagination and
 * sorting (CONTRACT §3 `GET /users`), create + edit modal, deactivation switch
 * with undo, soft delete behind a confirm dialog with `toastUndo` wired to
 * `POST /users/:id/restore` (inside `useDeleteUser`), and a bulk-invite flow.
 */
import * as React from 'react';
import { Pencil, Search, Trash2, UserPlus, Users as UsersIcon } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  IconButton,
  Input,
  Pagination,
  Select,
  Switch,
  type Column,
  type SortValue,
} from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { ErrorBlock } from '@/components/portal/State';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { normalizeSort, sortDescription, USER_SORTS } from '@/lib/portal/sorting';
import { isManagerRole } from '@/lib/portal/nav';
import { useDeleteUser, useDepartments, useToggleUserActive, useUsers } from '@/lib/api/hooks';
import { formatDate, fullName, ROLE_LABEL } from '@/lib/format';
import { RoleGate } from './RoleGate';
import { UserFormModal } from './UserFormModal';
import { BulkInvite } from './BulkInvite';
import type { Role, User } from '@/lib/api/types';

const PAGE_SIZE = 20;
const ROLE_FILTERS: Role[] = ['STUDENT', 'STAFF', 'ADMIN', 'SUPER_ADMIN'];

const ROLE_TONE: Record<Role, 'neutral' | 'info' | 'brand' | 'dark'> = {
  STUDENT: 'neutral',
  STAFF: 'info',
  ADMIN: 'brand',
  SUPER_ADMIN: 'dark',
};

const SORT_LABELS: Record<string, string> = {
  lastName: 'name',
  email: 'email',
  createdAt: 'date added',
};

export function UsersTable() {
  return (
    <RoleGate
      allow={isManagerRole}
      guidance="Only administrators manage people. If you need an account added or changed, contact your institution's administrator."
    >
      <UsersDirectory />
    </RoleGate>
  );
}

function UsersDirectory() {
  const [search, setSearch] = React.useState('');
  const [role, setRole] = React.useState<Role | ''>('');
  const [departmentId, setDepartmentId] = React.useState('');
  const [activeFilter, setActiveFilter] = React.useState<'active' | 'inactive' | ''>('');
  const [page, setPage] = React.useState(1);
  const [sort, setSort] = React.useState<SortValue>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<User | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  // Any filter change resets pagination — page 3 of an unfiltered list is
  // meaningless once the list shrinks.
  React.useEffect(() => setPage(1), [debouncedSearch, role, departmentId, activeFilter, sort]);

  const { data: departments } = useDepartments(true);
  const usersQuery = useUsers({
    search: debouncedSearch || undefined,
    role: role || undefined,
    departmentId: departmentId || undefined,
    isActive: activeFilter === '' ? undefined : activeFilter === 'active',
    page,
    pageSize: PAGE_SIZE,
    sort: normalizeSort(sort, USER_SORTS),
  });

  const toggleActive = useToggleUserActive();
  const deleteUser = useDeleteUser();

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;
  const filtersActive = Boolean(debouncedSearch || role || departmentId || activeFilter);

  const departmentName = React.useCallback(
    (user: User) => user.department?.name ?? departments?.find((d) => d.id === user.departmentId)?.name ?? null,
    [departments],
  );

  const columns = React.useMemo<Column<User>[]>(
    () => [
      {
        key: 'lastName',
        header: 'Person',
        sortable: true,
        className: 'min-w-[14rem]',
        render: (user) => (
          <span className="flex items-center gap-3">
            <Avatar firstName={user.firstName} lastName={user.lastName} src={user.avatarUrl} size="sm" />
            <span className="min-w-0">
              <span className="block truncate font-medium text-ink">{fullName(user)}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
          </span>
        ),
      },
      {
        key: 'role',
        header: 'Role',
        render: (user) => (
          <Badge tone={ROLE_TONE[user.role]} size="sm">
            {ROLE_LABEL[user.role]}
          </Badge>
        ),
      },
      {
        key: 'department',
        header: 'Department',
        className: 'hidden md:table-cell',
        render: (user) => <span className="text-sm text-ink-soft">{departmentName(user) ?? '—'}</span>,
      },
      {
        key: 'createdAt',
        header: 'Added',
        sortable: true,
        className: 'hidden lg:table-cell',
        render: (user) => <span className="text-sm tabular-nums text-muted">{formatDate(user.createdAt)}</span>,
      },
      {
        key: 'isActive',
        header: 'Active',
        render: (user) => (
          <Switch
            checked={user.isActive}
            disabled={toggleActive.isPending}
            onChange={(next) => toggleActive.mutate({ id: user.id, isActive: next })}
            label={`${user.isActive ? 'Deactivate' : 'Reactivate'} ${fullName(user)}`}
          />
        ),
      },
      {
        key: 'actions',
        header: <span className="sr-only">Actions</span>,
        className: 'text-right',
        render: (user) => (
          <span className="inline-flex items-center gap-1">
            <IconButton
              label={`Edit ${fullName(user)}`}
              size="iconSm"
              variant="ghost"
              onClick={() => {
                setEditing(user);
                setFormOpen(true);
              }}
            >
              <Pencil />
            </IconButton>
            <IconButton
              label={`Remove ${fullName(user)}`}
              size="iconSm"
              variant="ghost"
              className="hover:bg-danger-soft hover:text-danger"
              onClick={() => setPendingDelete(user)}
            >
              <Trash2 />
            </IconButton>
          </span>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departmentName, toggleActive.isPending],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="People"
        description="Everyone who signs in to your service desk: students, staff and administrators. Deactivating keeps history; removing hides the account and can be undone."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus aria-hidden />
              Invite in bulk
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              Add person
            </Button>
          </>
        }
      />

      <div className="cd-card overflow-hidden">
        <div className="grid gap-2.5 border-b border-line px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            aria-label="Search people by name, email or student ID"
            type="search"
            placeholder="Search name, email or ID…"
            value={search}
            leading={<Search aria-hidden />}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            aria-label="Filter by role"
            value={role}
            placeholder="All roles"
            onChange={(event) => setRole(event.target.value as Role | '')}
          >
            {ROLE_FILTERS.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABEL[value]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by department"
            value={departmentId}
            placeholder="All departments"
            onChange={(event) => setDepartmentId(event.target.value)}
          >
            {(departments ?? []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by account status"
            value={activeFilter}
            placeholder="Active and inactive"
            onChange={(event) => setActiveFilter(event.target.value as 'active' | 'inactive' | '')}
          >
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </Select>
        </div>

        {/* Live region: filter/pagination results are otherwise silent to AT. */}
        <p className="sr-only" role="status" aria-live="polite">
          {usersQuery.isFetching
            ? 'Loading people…'
            : meta
              ? `${meta.total} people, page ${meta.page} of ${Math.max(1, meta.totalPages)}. ${sortDescription(sort, SORT_LABELS)}.`
              : ''}
        </p>

        {usersQuery.isError ? (
          <ErrorBlock error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
        ) : (
          <>
            <DataTable
              caption="People at your institution"
              columns={columns}
              rows={users}
              rowKey={(user) => user.id}
              loading={usersQuery.isPending}
              skeletonRows={8}
              sort={sort}
              onSortChange={setSort}
              empty={
                filtersActive ? (
                  <EmptyState
                    icon={<Search />}
                    title="No one matches those filters"
                    message="Try a different search term, or clear the filters to see everyone again."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSearch('');
                          setRole('');
                          setDepartmentId('');
                          setActiveFilter('');
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={<UsersIcon />}
                    title="No people yet"
                    message="Add your first staff member, then bring students in one by one or with a bulk invite from your registry spreadsheet."
                    action={
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setEditing(null);
                          setFormOpen(true);
                        }}
                      >
                        Add person
                      </Button>
                    }
                    secondaryAction={
                      <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
                        Invite in bulk
                      </Button>
                    }
                  />
                )
              }
            />
            {meta && meta.total > 0 && (
              <Pagination page={meta.page} pageSize={meta.pageSize} total={meta.total} onChange={setPage} className="border-t border-line" />
            )}
          </>
        )}
      </div>

      <UserFormModal
        open={formOpen}
        user={editing}
        departments={departments ?? []}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <BulkInvite open={inviteOpen} departments={departments ?? []} onClose={() => setInviteOpen(false)} />

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteUser.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
        title={`Remove ${pendingDelete ? fullName(pendingDelete) : ''}?`}
        confirmLabel="Remove person"
        loading={deleteUser.isPending}
        message={
          <>
            This soft-deletes their sign-in. Their tickets, comments and history stay exactly where they are, and you
            can undo from the toast for a few seconds afterwards.
          </>
        }
      />
    </div>
  );
}
