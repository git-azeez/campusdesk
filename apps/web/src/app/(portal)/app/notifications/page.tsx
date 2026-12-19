'use client';

/** /app/notifications — the full board behind the bell menu. */
import * as React from 'react';
import { Bell } from 'lucide-react';
import { PageHeader } from '@/components/portal/PageHeader';
import { NotificationList } from '@/components/portal/content/NotificationList';
import { pluralise } from '@/lib/format';
import { useUnreadCount } from '@/lib/api/hooks';

export default function NotificationsPage() {
  const { data: unread = 0 } = useUnreadCount();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHeader
        title={<span className="font-display">Notifications</span>}
        description={
          unread > 0
            ? `You have ${pluralise(unread, 'unread notification')}. Ticket replies, status changes, assignments and announcements land here as they happen.`
            : 'You are all caught up. Ticket replies, status changes, assignments and announcements land here as they happen.'
        }
        actions={
          <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600" aria-hidden>
            <Bell className="size-4.5" />
          </span>
        }
      />

      <NotificationList />
    </div>
  );
}
