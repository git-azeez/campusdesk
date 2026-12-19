'use client';

/**
 * Bulk action bar for the desk queue.
 *
 * Floats above the bottom of the viewport while rows are selected. Every action
 * runs through `useUpdateTicket` (optimistic, with rollback), and the bar itself
 * is a `toolbar` so screen readers announce the control set, not stray buttons.
 */
import * as React from 'react';
import { CheckCheck, UserPlus, X } from 'lucide-react';
import { Button, IconButton, Select } from '@/components/ui';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/format';
import { pluralise } from '@/lib/format';
import type { TicketStatus, User } from '@/lib/api/types';

export interface BulkActionBarProps {
  count: number;
  users: User[];
  busy?: boolean;
  onClear: () => void;
  onSetStatus: (status: TicketStatus) => void;
  onAssign: (userId: string) => void;
  onAssignToMe: () => void;
}

export function BulkActionBar({ count, users, busy, onClear, onSetStatus, onAssign, onAssignToMe }: BulkActionBarProps) {
  const [status, setStatus] = React.useState<TicketStatus | ''>('');
  const [assigneeId, setAssigneeId] = React.useState('');

  if (count === 0) return null;

  return (
    <div
      role="toolbar"
      aria-label={`Bulk actions for ${pluralise(count, 'selected ticket')}`}
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-4xl flex-wrap items-center gap-2 rounded-card border border-brand-800 bg-brand-950 px-3 py-2.5 text-white shadow-lg sm:inset-x-6 sm:px-4"
    >
      <p className="mr-auto flex items-center gap-2 text-sm font-semibold tabular-nums" aria-live="polite">
        <CheckCheck className="size-4 text-brand-200" aria-hidden />
        {pluralise(count, 'ticket')} selected
      </p>

      <label className="sr-only" htmlFor="bulk-status">
        Set status for selected tickets
      </label>
      <Select
        id="bulk-status"
        className="h-9 w-auto min-w-[9.5rem] text-xs"
        value={status}
        disabled={busy}
        onChange={(event) => setStatus(event.target.value as TicketStatus | '')}
        placeholder="Set status…"
      >
        {STATUS_ORDER.map((value) => (
          <option key={value} value={value}>
            {STATUS_LABEL[value]}
          </option>
        ))}
      </Select>
      <Button
        variant="secondary"
        size="sm"
        disabled={!status || busy}
        onClick={() => {
          if (status) onSetStatus(status);
        }}
      >
        Apply
      </Button>

      <label className="sr-only" htmlFor="bulk-assignee">
        Assign selected tickets
      </label>
      <Select
        id="bulk-assignee"
        className="h-9 w-auto min-w-[9.5rem] text-xs"
        value={assigneeId}
        disabled={busy}
        onChange={(event) => setAssigneeId(event.target.value)}
        placeholder="Assign to…"
      >
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.firstName} {user.lastName}
          </option>
        ))}
      </Select>
      <Button
        variant="secondary"
        size="sm"
        disabled={!assigneeId || busy}
        onClick={() => {
          if (assigneeId) onAssign(assigneeId);
        }}
      >
        Assign
      </Button>

      <Button variant="outline" size="sm" className="border-brand-700 bg-transparent text-brand-100 hover:bg-brand-900 hover:text-white" disabled={busy} onClick={onAssignToMe}>
        <UserPlus aria-hidden />
        Me
      </Button>

      <IconButton
        label="Clear selection"
        size="iconSm"
        variant="ghost"
        className="text-brand-200 hover:bg-brand-900 hover:text-white"
        onClick={onClear}
        disabled={busy}
      >
        <X />
      </IconButton>
    </div>
  );
}
