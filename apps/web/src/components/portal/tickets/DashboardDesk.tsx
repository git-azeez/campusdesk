'use client';

/**
 * Staff/admin dashboard: metrics-driven stat cards, the created-vs-resolved
 * trend, category volume, the unassigned queue (with one-click claim) and a
 * recent-activity feed. Everything reads from `useMetrics` + `useTickets`;
 * `useMetrics` is STAFF+ only so this component is only mounted for desk roles.
 */
import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Clock, Inbox, Star, UserRound, Users } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Skeleton, StatCard } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { PageHeader } from '@/components/portal/PageHeader';
import { ExamplePanel } from '@/components/portal/ExamplePanel';
import { StarRating } from '@/components/portal/RatingWidget';
import { CategoryBarChart, TrendChart } from '@/components/portal/Charts';
import { useMetrics, useTickets, useUpdateTicket } from '@/lib/api/hooks';
import { formatDuration, timeAgo, truncate } from '@/lib/format';
import { acknowledgeStatus } from '@/lib/portal/ticketFlow';
import { AssignToMeButton, TicketMiniList } from './TicketMiniList';
import type { Ticket, User } from '@/lib/api/types';

export function DashboardDesk({ user }: { user: User }) {
  const metrics = useMetrics();
  const openQueue = useTickets({ scope: 'all', status: 'OPEN', sort: '-createdAt', pageSize: 25 });
  const recent = useTickets({ scope: 'all', sort: '-createdAt', pageSize: 8 });
  const update = useUpdateTicket();

  const unassigned = React.useMemo(
    () => (openQueue.data?.data ?? []).filter((ticket) => !ticket.assignedTo).slice(0, 6),
    [openQueue.data],
  );

  // `metrics` is either loading, errored, or populated — binding `data` lets the
  // JSX below narrow cleanly instead of repeating `metrics.data?` everywhere.
  const m = metrics.data;

  const claim = (ticket: Ticket) => {
    const ack = acknowledgeStatus(ticket);
    update.mutate({
      id: ticket.id,
      patch: { assignedToId: user.id, ...(ack ? { status: ack } : {}) },
      successMessage: `${ticket.ref} assigned to you`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service desk"
        description="Demand, output and the queues that need you first. Start with SLA breaches, then clear the unassigned queue."
        actions={
          <Link href="/app/tickets">
            <Button variant="outline">
              <Inbox aria-hidden />
              Open the queue
            </Button>
          </Link>
        }
      />

      {/* --------------------------------------------------------- metrics --- */}
      {metrics.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[7.5rem] w-full" />
          ))}
        </div>
      ) : metrics.error ? (
        <ErrorBlock error={metrics.error} onRetry={() => void metrics.refetch()} />
      ) : m ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total tickets" value={m.total} tone="brand" icon={<Users />} hint="All time, this institution." />
          <StatCard label="Open" value={m.open} tone="brand" icon={<Inbox />} hint="Waiting to be acknowledged." />
          <StatCard label="In progress" value={m.inProgress} tone="violet" icon={<Clock />} hint={`${m.pendingStudent} waiting on a student.`} />
          <StatCard label="SLA breached" value={m.slaBreached} tone="danger" icon={<AlertTriangle />} hint="Past their response target." />
          <StatCard label="Unassigned" value={m.unassigned} tone="warn" icon={<UserRound />} hint="The queue nobody owns yet." />
          <StatCard label="Avg resolution" value={formatDuration(m.avgResolutionHours)} tone="accent" icon={<CheckCircle2 />} hint={`First reply in ${formatDuration(m.avgFirstReplyHours)} on average.`} />
          <StatCard
            label="Avg rating"
            value={
              <span className="flex items-center gap-2">
                {m.avgRating ? m.avgRating.toFixed(1) : '—'}
                {m.avgRating ? <StarRating value={m.avgRating} showValue={false} size="sm" /> : null}
              </span>
            }
            tone="accent"
            icon={<Star />}
            hint="Student satisfaction on resolved tickets."
          />
          <StatCard label="Resolved" value={m.resolved} tone="accent" icon={<CheckCircle2 />} hint={`${m.closed} closed.`} />
        </div>
      ) : null}

      {/* ---------------------------------------------------------- charts --- */}
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            title="Created vs resolved"
            description="Last 14 days. Lines tracking together means the desk is keeping up."
            action={
              <Link href="/app/tickets" className="cd-link text-sm">
                Queue
              </Link>
            }
          />
          <CardBody>
            {metrics.isLoading ? (
              <LoadingBlock rows={3} label="Loading trend" />
            ) : metrics.error ? (
              <ErrorBlock error={metrics.error} onRetry={() => void metrics.refetch()} compact />
            ) : (
              <TrendChart trend={m?.trend ?? []} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Volume by category" description="A category carrying a third of volume is a process problem." />
          <CardBody>
            {metrics.isLoading ? (
              <LoadingBlock rows={3} label="Loading categories" />
            ) : metrics.error ? (
              <ErrorBlock error={metrics.error} onRetry={() => void metrics.refetch()} compact />
            ) : (
              <CategoryBarChart data={m?.byCategory ?? []} />
            )}
          </CardBody>
        </Card>
      </div>

      <ExamplePanel example="sla-chart" />

      {/* ------------------------------------------- unassigned + activity --- */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Unassigned queue"
            description="Assignment is the cheapest intervention available — claim one before reading anything else."
            icon={<UserRound />}
            action={
              <Link href="/app/tickets" className="cd-link text-sm">
                Triage all
              </Link>
            }
          />
          <CardBody className="pt-1">
            {openQueue.isLoading ? (
              <LoadingBlock rows={3} label="Loading unassigned tickets" />
            ) : openQueue.error ? (
              <ErrorBlock error={openQueue.error} onRetry={() => void openQueue.refetch()} compact />
            ) : unassigned.length === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted">
                Nothing unassigned in the open queue. Clear work — keep it that way.
              </p>
            ) : (
              <TicketMiniList
                tickets={unassigned}
                action={(ticket) => (
                  <AssignToMeButton onAssign={() => claim(ticket)} pending={update.isPending} />
                )}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            description="The newest tickets across the institution."
            icon={<Clock />}
            action={
              <Link href="/app/tickets" className="cd-link text-sm">
                View all
              </Link>
            }
          />
          <CardBody className="pt-1">
            {recent.isLoading ? (
              <LoadingBlock rows={3} label="Loading recent tickets" />
            ) : recent.error ? (
              <ErrorBlock error={recent.error} onRetry={() => void recent.refetch()} compact />
            ) : (recent.data?.data.length ?? 0) === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted">No tickets yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {(recent.data?.data ?? []).map((ticket) => (
                  <li key={ticket.id}>
                    <Link
                      href={`/app/tickets/${ticket.id}`}
                      className="group flex items-center gap-3 rounded-control px-2 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-2xs text-muted">{ticket.ref}</span>
                        <span className="mt-0.5 block truncate text-sm text-ink group-hover:text-brand-700">
                          {truncate(ticket.title, 60)}
                        </span>
                      </span>
                      <time className="shrink-0 text-2xs text-muted" dateTime={ticket.createdAt}>
                        {timeAgo(ticket.createdAt)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
