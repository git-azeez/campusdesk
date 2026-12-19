'use client';

/**
 * Announcement detail — a clean readable view for students, plus the desk
 * action bar (edit, publish/archive, delete with undo) for staff.
 *
 * CONTRACT §3 has no `GET /announcements/:id`, so the announcement is located
 * inside the (cached) list payload; the shell's query cache makes this cheap
 * when the user arrives from the board.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Megaphone, Pencil, Send, Trash2, Users } from 'lucide-react';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { PlainBody } from '@/components/portal/PlainBody';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { formatDateTime, fullName, truncate } from '@/lib/format';
import { isDeskRole } from '@/lib/portal/nav';
import { useSession } from '@/lib/auth/session';
import { useAnnouncements, useDeleteAnnouncement, usePublishAnnouncement } from '@/lib/api/hooks';
import { AnnouncementComposer } from './AnnouncementComposer';
import { rememberAnnouncementRead } from './StudentAnnouncements';
import {
  ANNOUNCEMENT_STATUS_LABEL,
  ANNOUNCEMENT_STATUS_TONE,
  audienceLabel,
  isExpired,
} from './logic';

export function AnnouncementDetail({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useSession();
  const desk = isDeskRole(user?.role);

  const [composerOpen, setComposerOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [liveMessage, setLiveMessage] = React.useState('');

  // Generous page so deep-linked ids resolve; list caches make this near-free
  // when arriving from the board.
  const list = useAnnouncements({ page: 1, pageSize: 200 });
  const announcement = list.data?.data.find((item) => item.id === id);

  const publish = usePublishAnnouncement('publish');
  const archive = usePublishAnnouncement('archive');
  const remove = useDeleteAnnouncement();

  // A student opening the detail page counts as having read it.
  React.useEffect(() => {
    if (announcement && !desk) rememberAnnouncementRead(announcement.id);
  }, [announcement, desk]);

  if (list.isLoading) {
    return (
      <div className="space-y-4">
        <LoadingBlock rows={1} label="Loading announcement" />
        <LoadingBlock rows={3} label="Loading announcement body" />
      </div>
    );
  }

  if (list.isError) {
    return (
      <div className="space-y-4">
        <PageHeader title={<span className="font-display">Announcement</span>} crumbs={[{ label: 'Announcements', href: '/app/announcements' }, { label: 'Could not load' }]} />
        <div className="cd-card">
          <ErrorBlock error={list.error} onRetry={() => void list.refetch()} />
        </div>
      </div>
    );
  }

  if (!announcement) {
    return (
      <div className="space-y-4">
        <PageHeader title={<span className="font-display">Announcement</span>} crumbs={[{ label: 'Announcements', href: '/app/announcements' }, { label: 'Not found' }]} />
        <div className="cd-card">
          <EmptyState
            icon={<Megaphone />}
            title="We could not find that announcement"
            message="It may have been deleted, archived out of your view, or the link is out of date. The board lists everything currently available to you."
            action={
              <Button variant="outline" size="sm" onClick={() => router.push('/app/announcements')}>
                Back to the board
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const expired = isExpired(announcement);

  return (
    <div className="space-y-4">
      <PageHeader
        crumbs={[
          { label: 'Announcements', href: '/app/announcements' },
          { label: truncate(announcement.title, 40) },
        ]}
        title={<span className="font-display">{announcement.title}</span>}
        actions={
          desk ? (
            <>
              {announcement.status === 'DRAFT' && (
                <Button
                  variant="accent"
                  size="sm"
                  loading={publish.isPending}
                  onClick={() =>
                    publish.mutate(announcement.id, { onSuccess: () => setLiveMessage('Announcement published to students.') })
                  }
                >
                  <Send aria-hidden />
                  Publish
                </Button>
              )}
              {announcement.status === 'PUBLISHED' && (
                <Button
                  variant="outline"
                  size="sm"
                  loading={archive.isPending}
                  onClick={() =>
                    archive.mutate(announcement.id, { onSuccess: () => setLiveMessage('Announcement archived.') })
                  }
                >
                  <Archive aria-hidden />
                  Archive
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setComposerOpen(true)}>
                <Pencil aria-hidden />
                Edit
              </Button>
              <Button variant="dangerOutline" size="sm" onClick={() => setConfirming(true)}>
                <Trash2 aria-hidden />
                Delete
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {desk && (
            <Badge tone={ANNOUNCEMENT_STATUS_TONE[announcement.status]}>
              {ANNOUNCEMENT_STATUS_LABEL[announcement.status]}
            </Badge>
          )}
          {announcement.isPinned && (
            <Badge tone="brand">Pinned</Badge>
          )}
          {expired && <Badge tone="neutral">Expired {formatDateTime(announcement.expiresAt)}</Badge>}
          <Badge tone="neutral">
            <Users aria-hidden />
            {audienceLabel(announcement)}
          </Badge>
        </div>
      </PageHeader>

      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>

      <article className="cd-card overflow-hidden">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-canvas/60 px-5 py-3 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <Avatar
              firstName={announcement.author?.firstName}
              lastName={announcement.author?.lastName}
              src={announcement.author?.avatarUrl}
              size="sm"
            />
            <span className="font-medium text-ink-soft">{fullName(announcement.author)}</span>
          </span>
          <span aria-hidden>·</span>
          <time dateTime={announcement.publishedAt ?? announcement.createdAt}>
            {announcement.publishedAt
              ? `Published ${formatDateTime(announcement.publishedAt)}`
              : `Drafted ${formatDateTime(announcement.createdAt)}`}
          </time>
          {announcement.expiresAt && !expired && (
            <>
              <span aria-hidden>·</span>
              <span>Valid until {formatDateTime(announcement.expiresAt)}</span>
            </>
          )}
        </header>
        <div className="px-5 py-5 sm:px-6">
          <PlainBody body={announcement.body} />
        </div>
      </article>

      <Button variant="ghost" size="sm" onClick={() => router.push('/app/announcements')}>
        ← Back to announcements
      </Button>

      {desk && (
        <>
          <AnnouncementComposer
            open={composerOpen}
            initial={announcement}
            onClose={() => setComposerOpen(false)}
            onSaved={(message) => setLiveMessage(`${message}.`)}
          />
          <ConfirmDialog
            open={confirming}
            onClose={() => setConfirming(false)}
            onConfirm={() =>
              remove.mutate(announcement.id, {
                onSuccess: () => {
                  setConfirming(false);
                  router.push('/app/announcements');
                },
              })
            }
            title="Delete this announcement?"
            message={
              <>
                <strong className="text-ink">“{announcement.title}”</strong> will be removed from the board. This is a
                soft delete — the undo action in the toast that follows restores it exactly as it was.
              </>
            }
            confirmLabel="Delete"
            loading={remove.isPending}
          />
        </>
      )}
    </div>
  );
}
