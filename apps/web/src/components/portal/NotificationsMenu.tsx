'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell, BellOff, CheckCheck, Megaphone, Ticket, UserRound } from 'lucide-react';
import { Button, Skeleton, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/format';
import { useMarkAllNotificationsRead, useNotifications } from '@/lib/api/hooks';
import type { Notification, NotificationType } from '@/lib/api/types';
import { Popover } from './Popover';
import { ErrorBlock } from './State';

function iconFor(type: NotificationType): React.ReactNode {
  switch (type) {
    case 'ANNOUNCEMENT':
      return <Megaphone aria-hidden />;
    case 'ACCOUNT':
      return <UserRound aria-hidden />;
    default:
      return <Ticket aria-hidden />;
  }
}

export function NotificationsMenu({
  unreadCount,
  onReadOne,
}: {
  unreadCount: number;
  onReadOne: (notification: Notification) => void;
}) {
  const [open, setOpen] = React.useState(false);
  // Only fetch the list once the bell is opened — the unread badge above it is
  // driven by a separate, cheap count query in the shell.
  const { data, isLoading, isError, error, refetch } = useNotifications({ page: 1, pageSize: 8 }, { enabled: open });
  const markAll = useMarkAllNotificationsRead();

  const notifications = data?.data ?? [];

  return (
    <Popover
      label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      panelClassName="w-[min(22rem,calc(100vw-2rem))]"
      onOpenChange={setOpen}
      trigger={
        <span className="relative flex items-center">
          <Bell className="size-4" aria-hidden />
          {unreadCount > 0 && (
            <span
              className={cn(
                'absolute -right-1.5 -top-1.5 flex min-w-[16px] items-center justify-center rounded-pill bg-danger px-1 text-[10px] font-bold leading-4 text-white',
                'animate-pulse-ring',
              )}
              aria-hidden
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
      }
    >
      {({ close }) => (
        <div>
          <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Notifications</p>
              <p className="text-2xs text-muted" role="status" aria-live="polite">
                {unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up'}
              </p>
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => markAll.mutate(undefined)}
              disabled={unreadCount === 0 || markAll.isPending}
            >
              {markAll.isPending ? <Spinner /> : <CheckCheck aria-hidden />}
              Mark all read
            </Button>
          </header>

          <div className="max-h-[22rem] overflow-y-auto">
            {isLoading ? (
              <div className="space-y-3 p-4" aria-hidden>
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex gap-3">
                    <Skeleton className="size-8 shrink-0 rounded-pill" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isError ? (
              <ErrorBlock compact error={error} onRetry={() => void refetch()} className="m-3" />
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <BellOff className="size-6 text-line-strong" aria-hidden />
                <p className="text-sm font-medium text-ink-soft">Nothing to show</p>
                <p className="text-xs text-muted">Ticket replies, assignments and announcements land here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((notification) => {
                  const unread = !notification.readAt;
                  const inner = (
                    <>
                      <span
                        className={cn(
                          'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-pill [&_svg]:size-4',
                          unread ? 'bg-brand-50 text-brand-600' : 'bg-canvas text-muted-soft',
                        )}
                        aria-hidden
                      >
                        {iconFor(notification.type)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-sm', unread ? 'font-semibold text-ink' : 'text-ink-soft')}>
                          {notification.title}
                        </span>
                        {notification.body && (
                          <span className="mt-0.5 block text-xs leading-snug text-muted line-clamp-2">{notification.body}</span>
                        )}
                        <span className="mt-1 block text-2xs text-muted-soft">{timeAgo(notification.createdAt)}</span>
                      </span>
                      {unread && <span className="mt-2 size-2 shrink-0 rounded-pill bg-brand-500" aria-hidden />}
                    </>
                  );

                  return (
                    <li key={notification.id}>
                      {notification.link ? (
                        <Link
                          href={notification.link}
                          onClick={() => {
                            onReadOne(notification);
                            close();
                          }}
                          className={cn(
                            'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50/60',
                            unread && 'bg-brand-50/30',
                          )}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onReadOne(notification);
                            close();
                          }}
                          className={cn(
                            'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50/60',
                            unread && 'bg-brand-50/30',
                          )}
                        >
                          {inner}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <footer className="border-t border-line bg-canvas/60 px-4 py-2.5">
            <Link
              href="/app/notifications"
              onClick={close}
              className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-600 hover:underline"
            >
              View all notifications
              <span aria-hidden>→</span>
            </Link>
          </footer>
        </div>
      )}
    </Popover>
  );
}
