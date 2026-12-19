'use client';

/**
 * The ticket queue table.
 *
 * Wraps the UI-kit `DataTable` with CampusDesk's ticket columns: sortable
 * created/due/priority (exactly the API's `sort` values), a multi-select column
 * for the bulk action bar, and role-aware columns — students never see the
 * requester column because every row is theirs.
 */
import * as React from 'react';
import { UserRound } from 'lucide-react';
import { Avatar, Checkbox, DataTable, PriorityBadge, StatusBadge, type Column, type SortValue } from '@/components/ui';
import { cn } from '@/lib/cn';
import { dueLabel, fullName, timeAgo } from '@/lib/format';
import type { Ticket } from '@/lib/api/types';

export interface TicketTableProps {
  rows: Ticket[];
  loading?: boolean;
  sort: SortValue;
  onSortChange: (next: SortValue) => void;
  onRowClick: (ticket: Ticket) => void;
  /** Desk-only: renders the multi-select column and the requester column. */
  selectable?: boolean;
  selected?: string[];
  allSelected?: boolean;
  onToggleRow?: (id: string) => void;
  onToggleAll?: () => void;
  empty?: React.ReactNode;
  selectedKey?: string | null;
}

export function TicketTable({
  rows,
  loading,
  sort,
  onSortChange,
  onRowClick,
  selectable = false,
  selected = [],
  allSelected = false,
  onToggleRow,
  onToggleAll,
  empty,
  selectedKey,
}: TicketTableProps) {
  const columns = React.useMemo(() => {
    const cols: Column<Ticket>[] = [];

    if (selectable) {
      cols.push({
        key: 'select',
        className: 'w-10 pr-0',
        header: (
          <span onClick={(event) => event.stopPropagation()} className="flex items-center">
            <Checkbox
              label={<span className="sr-only">Select all tickets on this page</span>}
              checked={allSelected}
              onChange={() => onToggleAll?.()}
            />
          </span>
        ),
        render: (ticket) => (
          <span onClick={(event) => event.stopPropagation()} className="flex items-center">
            <Checkbox
              label={<span className="sr-only">Select {ticket.ref}</span>}
              checked={selected.includes(ticket.id)}
              onChange={() => onToggleRow?.(ticket.id)}
            />
          </span>
        ),
      });
    }

    cols.push({
      key: 'title',
      header: 'Ticket',
      render: (ticket) => (
        <span className="block min-w-0">
          <span className="block font-mono text-2xs text-muted">{ticket.ref}</span>
          <span className="mt-0.5 block max-w-[46ch] truncate font-medium text-ink" title={ticket.title}>
            {ticket.title}
          </span>
          <span className="mt-0.5 block text-xs text-muted sm:hidden">{ticket.category?.name}</span>
        </span>
      ),
    });

    cols.push({
      key: 'status',
      header: 'Status',
      render: (ticket) => <StatusBadge status={ticket.status} />,
    });

    cols.push({
      key: 'priority',
      header: 'Priority',
      sortable: true,
      render: (ticket) => <PriorityBadge priority={ticket.priority} />,
    });

    cols.push({
      key: 'category',
      header: 'Category',
      className: 'hidden md:table-cell',
      render: (ticket) => <span className="text-xs text-ink-soft">{ticket.category?.name ?? '—'}</span>,
    });

    if (selectable) {
      cols.push({
        key: 'createdBy',
        header: 'Student',
        className: 'hidden lg:table-cell',
        render: (ticket) => (
          <span className="flex items-center gap-2">
            <Avatar firstName={ticket.createdBy?.firstName} lastName={ticket.createdBy?.lastName} src={ticket.createdBy?.avatarUrl} size="xs" />
            <span className="max-w-[14ch] truncate text-xs text-ink-soft">{fullName(ticket.createdBy)}</span>
          </span>
        ),
      });
    }

    cols.push({
      key: 'assignedTo',
      header: 'Assignee',
      className: 'hidden lg:table-cell',
      render: (ticket) =>
        ticket.assignedTo ? (
          <span className="flex items-center gap-2">
            <Avatar firstName={ticket.assignedTo.firstName} lastName={ticket.assignedTo.lastName} src={ticket.assignedTo.avatarUrl} size="xs" />
            <span className="max-w-[14ch] truncate text-xs text-ink-soft">{fullName(ticket.assignedTo)}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <UserRound className="size-3.5" aria-hidden />
            Unassigned
          </span>
        ),
    });

    cols.push({
      key: 'createdAt',
      header: 'Raised',
      sortable: true,
      className: 'hidden sm:table-cell whitespace-nowrap',
      render: (ticket) => <span className="text-xs text-muted">{timeAgo(ticket.createdAt)}</span>,
    });

    cols.push({
      key: 'dueAt',
      header: 'SLA',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (ticket) => {
        const due = dueLabel(ticket.dueAt);
        return (
          <span
            className={cn(
              'text-xs tabular-nums',
              ticket.slaBreached || due.overdue ? 'font-semibold text-danger' : 'text-muted',
            )}
          >
            {due.text}
          </span>
        );
      },
    });

    return cols;
  }, [selectable, selected, allSelected, onToggleRow, onToggleAll]);

  return (
    <DataTable<Ticket>
      columns={columns}
      rows={rows}
      rowKey={(ticket) => ticket.id}
      loading={loading}
      skeletonRows={8}
      empty={empty}
      onRowClick={onRowClick}
      sort={sort}
      onSortChange={onSortChange}
      selectedKey={selectedKey}
      caption="Tickets in the current queue view"
      className="rounded-card border border-line bg-surface shadow-sm"
    />
  );
}
