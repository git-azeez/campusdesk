'use client';

/**
 * Row-click detail drawer for the queue.
 *
 * Thin wrapper: `Drawer` (UI kit) owns Escape/scroll-lock/focus-restore, this
 * component owns fetching the full ticket (thread, events, attachments) and
 * handing it to the shared `TicketDetail`. Focus is moved into the panel on
 * open via the `tabIndex={-1}` target inside.
 */
import * as React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Button, Drawer, PriorityBadge, StatusBadge } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { useTicket } from '@/lib/api/hooks';
import { truncate } from '@/lib/format';
import { TicketDetail } from './TicketDetail';

export interface TicketDrawerProps {
  ticketId: string | null;
  onClose: () => void;
}

export function TicketDrawer({ ticketId, onClose }: TicketDrawerProps) {
  const { data: ticket, isLoading, error, refetch, isFetching } = useTicket(ticketId);
  const panelRef = React.useRef<HTMLDivElement>(null);

  // Move focus into the drawer once it is on screen (restore-on-close is the
  // UI kit's `useDismiss` job).
  React.useEffect(() => {
    if (ticketId) panelRef.current?.focus();
  }, [ticketId]);

  return (
    <Drawer
      open={Boolean(ticketId)}
      onClose={onClose}
      width="max-w-3xl"
      title={ticket ? `${ticket.ref} — ${truncate(ticket.title, 60)}` : 'Loading ticket'}
      subtitle={ticket ? `${ticket.category?.name ?? ''}${ticket.department ? ` · ${ticket.department.name}` : ''}` : undefined}
      badge={
        ticket ? (
          <span className="flex items-center gap-1.5">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </span>
        ) : undefined
      }
      footer={
        ticket ? (
          <>
            <span className="mr-auto text-xs text-muted">
              Press <kbd className="rounded border border-line bg-canvas px-1 font-mono text-2xs">Esc</kbd> to close
            </span>
            <Link href={`/app/tickets/${ticket.id}`}>
              <Button variant="outline" size="sm">
                <ExternalLink aria-hidden />
                Open full page
              </Button>
            </Link>
          </>
        ) : undefined
      }
    >
      <div ref={panelRef} tabIndex={-1} className="focus:outline-none">
        {isLoading || !ticket ? (
          error ? (
            <ErrorBlock error={error} onRetry={() => void refetch()} />
          ) : (
            <LoadingBlock rows={4} label="Loading ticket" />
          )
        ) : (
          <TicketDetail ticket={ticket} onDeleted={onClose} className={isFetching ? 'opacity-80 transition-opacity' : undefined} />
        )}
      </div>
    </Drawer>
  );
}
