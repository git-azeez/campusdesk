'use client';

/**
 * Compact ticket rows used by the dashboards (recent tickets, unassigned
 * queue). Links to the deep-linkable detail page; the queue itself uses the
 * full `TicketTable` + drawer instead.
 */
import * as React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Button, PriorityBadge, StatusBadge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { dueLabel, timeAgo, truncate } from '@/lib/format';
import type { Ticket } from '@/lib/api/types';

export function TicketMiniList({
  tickets,
  action,
  className,
}: {
  tickets: Ticket[];
  /** Optional per-row action, e.g. "Assign to me" on the unassigned queue. */
  action?: (ticket: Ticket) => React.ReactNode;
  className?: string;
}) {
  return (
    <ul className={cn('divide-y divide-line', className)}>
      {tickets.map((ticket) => {
        const due = dueLabel(ticket.dueAt);
        return (
          <li key={ticket.id} className="flex items-center gap-3 px-1 py-3">
            <Link
              href={`/app/tickets/${ticket.id}`}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-2xs text-muted">{ticket.ref}</span>
                <span className="mt-0.5 block truncate text-sm font-medium text-ink group-hover:text-brand-700">
                  {truncate(ticket.title, 70)}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted">
                  <span>{ticket.category?.name}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={ticket.createdAt}>{timeAgo(ticket.createdAt)}</time>
                  {ticket.dueAt && (
                    <>
                      <span aria-hidden>·</span>
                      <span className={cn('tabular-nums', (ticket.slaBreached || due.overdue) && 'font-semibold text-danger')}>
                        {due.text}
                      </span>
                    </>
                  )}
                </span>
              </span>
              <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
              </span>
              <ChevronRight className="size-4 shrink-0 text-line-strong transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            {action && <span className="shrink-0">{action(ticket)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Quick "Assign to me" used on the desk dashboard's unassigned queue. */
export function AssignToMeButton({
  onAssign,
  pending,
}: {
  onAssign: () => void;
  pending?: boolean;
}) {
  return (
    <Button variant="outline" size="xs" onClick={onAssign} disabled={pending}>
      Assign to me
    </Button>
  );
}
