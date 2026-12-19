'use client';

/**
 * /app/announcements — one route, two experiences.
 *
 * STAFF/ADMIN/SUPER_ADMIN get the desk: status tabs, counts, search, compose
 * and publish. STUDENT gets the board: published only, pinned first, with an
 * unread distinction. Auth gating and chrome are the shell's job.
 */
import * as React from 'react';
import { Megaphone } from 'lucide-react';
import { PageHeader } from '@/components/portal/PageHeader';
import { ExamplePanel } from '@/components/portal/ExamplePanel';
import { Spinner } from '@/components/ui';
import { useSession } from '@/lib/auth/session';
import { isDeskRole } from '@/lib/portal/nav';
import { DeskAnnouncements } from '@/components/portal/content/DeskAnnouncements';
import { StudentAnnouncements } from '@/components/portal/content/StudentAnnouncements';

export default function AnnouncementsPage() {
  const { user } = useSession();

  if (!user) {
    return (
      <div className="flex justify-center py-16" role="status" aria-live="polite">
        <Spinner label="Loading announcements" />
      </div>
    );
  }

  const desk = isDeskRole(user.role);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <PageHeader
        title={<span className="font-display">Announcements</span>}
        description={
          desk
            ? 'Publish the dates, deadlines and changes that stop tickets arriving. Every announcement should carry a date, who it affects, what students must do and where to get help.'
            : 'Dates, deadlines and changes from your institution’s service desk. Pinned announcements carry a deadline — read those first.'
        }
        actions={
          <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600" aria-hidden>
            <Megaphone className="size-4.5" />
          </span>
        }
      />

      {desk ? <DeskAnnouncements /> : <StudentAnnouncements />}

      <ExamplePanel example="announcement" />
    </div>
  );
}
