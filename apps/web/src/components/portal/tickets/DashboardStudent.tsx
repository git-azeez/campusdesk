'use client';

/**
 * Student dashboard: my numbers, a prominent way to raise a ticket, my recent
 * tickets, announcements (pinned first) and suggested KB articles. Every panel
 * degrades independently — one failing endpoint never blanks the page.
 */
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Inbox, Megaphone, Plus, Ticket as TicketIcon } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Skeleton, StatCard } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { PageHeader } from '@/components/portal/PageHeader';
import { useAnnouncements, useKbArticles, useStatusCounts, useTickets } from '@/lib/api/hooks';
import { timeAgo, truncate } from '@/lib/format';
import { TicketMiniList } from './TicketMiniList';
import type { User } from '@/lib/api/types';

export function DashboardStudent({ user }: { user: User }) {
  const router = useRouter();
  const counts = useStatusCounts({ scope: 'mine' });
  const recent = useTickets({ scope: 'mine', sort: '-createdAt', pageSize: 5 });
  const announcements = useAnnouncements({ pageSize: 6 });
  const kb = useKbArticles({ pageSize: 4 });

  const sortedAnnouncements = React.useMemo(() => {
    const items = [...(announcements.data?.data ?? [])];
    items.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const at = new Date(a.publishedAt ?? a.createdAt).getTime();
      const bt = new Date(b.publishedAt ?? b.createdAt).getTime();
      return bt - at;
    });
    return items;
  }, [announcements.data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.firstName}`}
        description="Raise a ticket about syllabus, exams, results, fees, accommodation, admissions, library or IT — and track the desk's answers here."
        actions={
          <Button variant="primary" size="lg" onClick={() => router.push('/app/tickets/new')}>
            <Plus aria-hidden />
            Raise a ticket
          </Button>
        }
      />

      {/* ------------------------------------------------------- stat cards -- */}
      {counts.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-[7.5rem] w-full" />
          ))}
        </div>
      ) : counts.error ? (
        <ErrorBlock error={counts.error} onRetry={() => void counts.refetch()} compact />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="My open tickets" value={counts.data?.OPEN ?? 0} tone="brand" icon={<Inbox />} hint="Raised and waiting for the desk." />
          <StatCard label="In progress" value={counts.data?.IN_PROGRESS ?? 0} tone="violet" icon={<TicketIcon />} hint="Someone on the desk is working on it." />
          <StatCard label="Awaiting me" value={counts.data?.PENDING_STUDENT ?? 0} tone="warn" icon={<Megaphone />} hint="The desk asked you something — reply to keep these moving." />
          <StatCard label="Resolved" value={counts.data?.RESOLVED ?? 0} tone="accent" icon={<BookOpen />} hint="Rate these so the desk knows how it went." />
        </div>
      )}

      {/* ---------------------------------------------------- recent tickets -- */}
      <Card>
        <CardHeader
          title="My recent tickets"
          icon={<TicketIcon />}
          action={
            <Link href="/app/tickets" className="cd-link text-sm">
              View all
            </Link>
          }
        />
        <CardBody className="pt-1">
          {recent.isLoading ? (
            <LoadingBlock rows={3} label="Loading your tickets" />
          ) : recent.error ? (
            <ErrorBlock error={recent.error} onRetry={() => void recent.refetch()} compact />
          ) : (recent.data?.data.length ?? 0) === 0 ? (
            <p className="px-1 py-8 text-center text-sm text-muted">
              You have not raised a ticket yet.{' '}
              <Button variant="link" size="xs" className="px-0 align-baseline" onClick={() => router.push('/app/tickets/new')}>
                Raise your first one
              </Button>{' '}
              — a specific title and a screenshot get you an answer fastest.
            </p>
          ) : (
            <TicketMiniList tickets={recent.data?.data ?? []} />
          )}
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* -------------------------------------------------- announcements -- */}
        <Card>
          <CardHeader
            title="Announcements"
            description="Pinned first, then the latest from your institution."
            icon={<Megaphone />}
            action={
              <Link href="/app/announcements" className="cd-link text-sm">
                View all
              </Link>
            }
          />
          <CardBody className="pt-1">
            {announcements.isLoading ? (
              <LoadingBlock rows={3} label="Loading announcements" />
            ) : announcements.error ? (
              <ErrorBlock error={announcements.error} onRetry={() => void announcements.refetch()} compact />
            ) : sortedAnnouncements.length === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted">No announcements right now.</p>
            ) : (
              <ul className="divide-y divide-line">
                {sortedAnnouncements.map((announcement) => (
                  <li key={announcement.id}>
                    <Link
                      href="/app/announcements"
                      className="group block rounded-control px-2 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink group-hover:text-brand-700">
                        {announcement.isPinned && (
                          <span className="rounded-pill bg-brand-600 px-2 py-px text-2xs font-semibold uppercase tracking-wide text-white">
                            Pinned
                          </span>
                        )}
                        {truncate(announcement.title, 80)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                        {truncate(announcement.body.replace(/^#+\s*/gm, ''), 160)}
                      </p>
                      <time className="mt-1 block text-2xs text-muted-soft" dateTime={announcement.publishedAt ?? announcement.createdAt}>
                        {timeAgo(announcement.publishedAt ?? announcement.createdAt)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* ----------------------------------------------------- kb articles -- */}
        <Card>
          <CardHeader
            title="Answers that might save you a ticket"
            description="Most-read knowledge-base articles at your institution."
            icon={<BookOpen />}
            action={
              <Link href="/app/kb" className="cd-link text-sm">
                Browse KB
              </Link>
            }
          />
          <CardBody className="pt-1">
            {kb.isLoading ? (
              <LoadingBlock rows={3} label="Loading knowledge base" />
            ) : kb.error ? (
              <ErrorBlock error={kb.error} onRetry={() => void kb.refetch()} compact />
            ) : (kb.data?.data.length ?? 0) === 0 ? (
              <p className="px-1 py-8 text-center text-sm text-muted">No articles published yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {(kb.data?.data ?? []).map((article) => (
                  <li key={article.id}>
                    <Link
                      href="/app/kb"
                      className="group block rounded-control px-2 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <p className="text-sm font-medium text-ink group-hover:text-brand-700">{truncate(article.title, 80)}</p>
                      {article.excerpt && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{truncate(article.excerpt, 150)}</p>}
                      <p className="mt-1 text-2xs text-muted-soft">
                        {article.category?.name ? `${article.category.name} · ` : ''}
                        {article.views} views · updated {timeAgo(article.updatedAt)}
                      </p>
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
