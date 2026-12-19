'use client';

/**
 * `/app/tickets/:id` — deep-linkable full-page ticket.
 *
 * Same capabilities as the queue drawer (shared `TicketDetail`), plus the rating
 * widget for the ticket author once the ticket is RESOLVED/CLOSED — enabled via
 * `showRating`. Auth/role gating and chrome are the shell's job.
 */
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import { Button } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { useTicket } from '@/lib/api/hooks';
import { TicketDetail } from '@/components/portal/tickets/TicketDetail';

export default function TicketDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';

  const { data: ticket, isLoading, error, refetch } = useTicket(id);

  const onDeleted = React.useCallback(() => router.push('/app/tickets'), [router]);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title={ticket ? ticket.title : 'Loading ticket'}
        description={
          ticket
            ? `${ticket.ref} · raised by ${ticket.createdBy?.firstName ?? 'a student'}${ticket.category ? ` · ${ticket.category.name}` : ''}`
            : undefined
        }
        crumbs={[
          { label: 'Dashboard', href: '/app' },
          { label: 'Tickets', href: '/app/tickets' },
          { label: ticket ? ticket.ref : 'Ticket' },
        ]}
        actions={
          <>
            <Button variant="outline" onClick={() => router.push('/app/tickets')}>
              <ArrowLeft aria-hidden />
              Back to queue
            </Button>
            <Button variant="primary" onClick={() => router.push('/app/tickets/new')}>
              <Plus aria-hidden />
              New ticket
            </Button>
          </>
        }
      />

      {isLoading ? (
        <LoadingBlock rows={6} label="Loading ticket" />
      ) : error ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : ticket ? (
        <TicketDetail ticket={ticket} showRating onDeleted={onDeleted} />
      ) : null}
    </div>
  );
}
