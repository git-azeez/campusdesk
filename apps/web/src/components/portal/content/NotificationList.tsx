'use client';

/**
 * Notifications board: unread filter, per-item mark-read, mark-all-read, type
 * icons, relative timestamps and click-through to `link`. Marking read is
 * optimistic with rollback (handled inside the hooks).
 */
import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRightLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Megaphone,
  MessageSquare,
  Timer,
  UserRound,
} from 'lucide-react';
import { Button, EmptyState, Pagination, Skeleton, Tabs } from '@/components/ui';
import { ErrorBlock } from '@/components/portal/State';
import { cn } from '@/lib/cn';
import { formatDateTime, pluralise, timeAgo } from '@/lib/format';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from '@/lib/api/hooks';
import type { Notification, NotificationType } from '@/lib/api/types';
import { isUnread, sortNotifications } from './logic';

const PAGE_SIZE = 15;

const TYPE_META: Record<NotificationType, { label: string; icon: React.ReactNode }> = {
  TICKET_ASSIGNED: { label: 'Assignment', icon: <UserRound aria-hidden /> },
  TICKET_STATUS: { label: 'Status change', icon: <ArrowRightLeft aria-hidden /> },
  TICKET_COMMENT: { label: 'Reply', icon: <MessageSquare aria-hidden /> },
  TICKET_SLA: { label: 'SLA', icon: <Timer aria-hidden /> },
  ANNOUNCEMENT: { label: 'Announcement', icon: <Megaphone aria-hidden /> },
  ACCOUNT: { label: 'Account', icon: <UserRound aria-hidden /> },
};

function ListSkeleton() {
  return (
    <div className="divide-y divide-line" aria-hidden>
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
          <Skeleton className="size-9 shrink-0 rounded-pill" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationList() {
  const [filter, setFilter] = React.useState<'ALL' | 'UNREAD'>('ALL');
  const [page, setPage] = React.useState(1);
  const [liveMessage, setLiveMessage] = React.useState('');

  React.useEffect(() => {
    setPage(1);
  }, [filter]);

  const { data: unread = 0 } = useUnreadCount();
  const list = useNotifications({
    unreadOnly: filter === 'UNREAD' ? true : undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const items = React.useMemo(() => sortNotifications(list.data?.data ?? [], 'newest'), [list.data]);

  const onMarkRead = (notification: Notification, announce = true) => {
    if (!isUnread(notification)) return;
    markRead.mutate(notification.id, {
      onSuccess: () => {
        if (announce) setLiveMessage(`“${notification.title}” marked as read.`);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={filter}
          onChange={(next) => setFilter(next as 'ALL' | 'UNREAD')}
          items={[
            { value: 'ALL', label: 'All' },
            { value: 'UNREAD', label: 'Unread', count: unread },
          ]}
        />
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 self-start sm:self-auto"
          disabled={unread === 0 || markAll.isPending}
          loading={markAll.isPending}
          onClick={() =>
            markAll.mutate(undefined, {
              onSuccess: () => setLiveMessage('All notifications marked as read.'),
              onError: () => setLiveMessage('Could not mark notifications as read.'),
            })
          }
        >
          <CheckCheck aria-hidden />
          Mark all read
        </Button>
      </div>

      {/* Confirmation of read actions for screen readers. */}
      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>

      <div className="cd-card overflow-hidden p-0">
        {list.isLoading ? (
          <>
            <span className="sr-only" role="status">Loading notifications…</span>
            <ListSkeleton />
          </>
        ) : list.isError ? (
          <ErrorBlock error={list.error} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={filter === 'UNREAD' ? <BellOff /> : <Bell />}
            title={filter === 'UNREAD' ? 'No unread notifications' : 'Nothing to show yet'}
            message={
              filter === 'UNREAD'
                ? 'You are all caught up. New ticket replies, assignments and announcements will appear here.'
                : 'Ticket replies, status changes, assignments and announcements land here as they happen.'
            }
            action={
              filter === 'UNREAD' ? (
                <Button variant="outline" size="sm" onClick={() => setFilter('ALL')}>
                  Show all notifications
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <p className="border-b border-line bg-canvas/60 px-4 py-2 text-xs text-muted sm:px-5" aria-live="polite">
              {pluralise(list.data?.meta.total ?? items.length, 'notification')} · newest first
            </p>
            <ul className="divide-y divide-line">
              {items.map((notification) => {
                const unread = isUnread(notification);
                const meta = TYPE_META[notification.type] ?? TYPE_META.ACCOUNT;

                const inner = (
                  <>
                    <span
                      className={cn(
                        'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-pill [&_svg]:size-4',
                        unread ? 'bg-brand-50 text-brand-600' : 'bg-canvas text-muted-soft',
                        notification.type === 'TICKET_SLA' && unread && 'bg-warn-soft text-[#92600A]',
                      )}
                      aria-hidden
                    >
                      {meta.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={cn('text-sm', unread ? 'font-semibold text-ink' : 'font-medium text-ink-soft')}>
                          {notification.title}
                        </span>
                        <span className="text-2xs uppercase tracking-[0.08em] text-muted-soft">{meta.label}</span>
                      </span>
                      {notification.body && (
                        <span className="mt-0.5 block text-sm leading-relaxed text-muted">{notification.body}</span>
                      )}
                      <time className="mt-1 block text-2xs text-muted-soft" dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
                        {timeAgo(notification.createdAt)}
                      </time>
                    </span>
                    {unread && (
                      <span className="mt-2 size-2 shrink-0 rounded-pill bg-brand-500" aria-hidden />
                    )}
                  </>
                );

                return (
                  <li key={notification.id} className={cn('relative', unread && 'bg-brand-50/30')}>
                    {notification.link ? (
                      <Link
                        href={notification.link}
                        onClick={() => onMarkRead(notification, false)}
                        className={cn(
                          'flex items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-5',
                          unread && 'pb-11 sm:pb-3.5',
                        )}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkRead(notification)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-5',
                          unread && 'pb-11 sm:pb-3.5',
                        )}
                      >
                        {inner}
                      </button>
                    )}
                    {unread && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(notification)}
                        aria-label={`Mark “${notification.title}” as read`}
                        className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-pill px-2 py-1 text-2xs font-semibold text-brand-600 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:bottom-2"
                      >
                        <Check className="size-3" aria-hidden />
                        Mark read
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {(list.data?.meta.total ?? 0) > PAGE_SIZE && (
              <Pagination
                className="border-t border-line"
                page={list.data?.meta.page ?? page}
                pageSize={list.data?.meta.pageSize ?? PAGE_SIZE}
                total={list.data?.meta.total ?? 0}
                onChange={setPage}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
