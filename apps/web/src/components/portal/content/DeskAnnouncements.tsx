'use client';

/**
 * Desk experience for /app/announcements (STAFF, ADMIN, SUPER_ADMIN).
 *
 * Status tabs with live counts, debounced search, pinned-first sorting,
 * publish/archive, edit via the composer modal, and soft delete whose undo
 * toast (wired inside `useDeleteAnnouncement`) restores via
 * `POST /announcements/:id/restore`.
 */
import * as React from 'react';
import { Megaphone, Plus, Search, X } from 'lucide-react';
import { Button, ConfirmDialog, EmptyState, Input, Tabs, Pagination } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { pluralise } from '@/lib/format';
import { useAnnouncements, useDeleteAnnouncement, usePublishAnnouncement } from '@/lib/api/hooks';
import type { Announcement, PublishStatus } from '@/lib/api/types';
import { AnnouncementCard } from './AnnouncementCard';
import { AnnouncementComposer } from './AnnouncementComposer';
import { sortAnnouncements } from './logic';

type StatusTab = 'ALL' | PublishStatus;

const TAB_ORDER: StatusTab[] = ['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'];
const TAB_LABEL: Record<StatusTab, string> = {
  ALL: 'All',
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

const PAGE_SIZE = 10;

const EMPTY_COPY: Record<StatusTab, { title: string; message: string }> = {
  ALL: {
    title: 'No announcements yet',
    message:
      'Announcements are how the desk stops tickets arriving. Write the first one with a date, who it affects and what students must do.',
  },
  DRAFT: {
    title: 'No drafts in progress',
    message: 'Start an announcement as a draft when you need a colleague to check the wording before it goes out.',
  },
  PUBLISHED: {
    title: 'Nothing published right now',
    message: 'Published announcements are what students see on their board. Pin the ones with a deadline.',
  },
  ARCHIVED: {
    title: 'No archived announcements',
    message: 'Archive an announcement once its deadline passes instead of deleting it — the wording stays available to the desk.',
  },
};

export function DeskAnnouncements() {
  const [tab, setTab] = React.useState<StatusTab>('ALL');
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [composerOpen, setComposerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Announcement | null>(null);
  const [confirming, setConfirming] = React.useState<Announcement | null>(null);
  const [liveMessage, setLiveMessage] = React.useState('');

  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  // Reset to the first page whenever the query shape changes.
  React.useEffect(() => {
    setPage(1);
  }, [tab, debouncedSearch]);

  const searchParam = debouncedSearch || undefined;

  const list = useAnnouncements({
    status: tab === 'ALL' ? undefined : tab,
    search: searchParam,
    page,
    pageSize: PAGE_SIZE,
  });

  // Tab counts follow the same search so the numbers always match the list.
  const countAll = useAnnouncements({ search: searchParam, page: 1, pageSize: 1 });
  const countDraft = useAnnouncements({ status: 'DRAFT', search: searchParam, page: 1, pageSize: 1 });
  const countPublished = useAnnouncements({ status: 'PUBLISHED', search: searchParam, page: 1, pageSize: 1 });
  const countArchived = useAnnouncements({ status: 'ARCHIVED', search: searchParam, page: 1, pageSize: 1 });
  const counts: Record<StatusTab, number | undefined> = {
    ALL: countAll.data?.meta.total,
    DRAFT: countDraft.data?.meta.total,
    PUBLISHED: countPublished.data?.meta.total,
    ARCHIVED: countArchived.data?.meta.total,
  };

  const publish = usePublishAnnouncement('publish');
  const archive = usePublishAnnouncement('archive');
  const remove = useDeleteAnnouncement();
  const busy = publish.isPending || archive.isPending || remove.isPending;

  const items = React.useMemo(() => sortAnnouncements(list.data?.data ?? [], 'pinned'), [list.data]);

  const openCreate = () => {
    setEditing(null);
    setComposerOpen(true);
  };

  const openEdit = (announcement: Announcement) => {
    setEditing(announcement);
    setComposerOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Input
            id="announcements-search"
            type="search"
            aria-label="Search announcements by title, body or author"
            placeholder="Search announcements…"
            value={search}
            leading={<Search aria-hidden />}
            trailing={
              search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="-mr-1 rounded-pill p-1 text-muted-soft transition-colors hover:bg-canvas hover:text-ink"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              ) : undefined
            }
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Button size="sm" onClick={openCreate} className="shrink-0">
          <Plus aria-hidden />
          New announcement
        </Button>
      </div>

      <Tabs
        value={tab}
        onChange={(next) => setTab(next as StatusTab)}
        items={TAB_ORDER.map((value) => ({
          value,
          label: TAB_LABEL[value],
          count: counts[value],
        }))}
      />

      {/* Publish / archive / delete confirmations land here for screen readers. */}
      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>

      {list.isLoading ? (
        <LoadingBlock rows={4} label="Loading announcements" />
      ) : list.isError ? (
        <div className="cd-card">
          <ErrorBlock error={list.error} onRetry={() => void list.refetch()} />
        </div>
      ) : items.length === 0 ? (
        <div className="cd-card">
          <EmptyState
            icon={<Megaphone />}
            title={debouncedSearch ? 'No announcements match that search' : EMPTY_COPY[tab].title}
            message={
              debouncedSearch
                ? `Nothing matches “${debouncedSearch}” in ${TAB_LABEL[tab] === 'All' ? 'any status' : TAB_LABEL[tab]}. Try a different phrase, or clear the search.`
                : EMPTY_COPY[tab].message
            }
            action={
              debouncedSearch ? (
                <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : (
                <Button size="sm" onClick={openCreate}>
                  <Plus aria-hidden />
                  New announcement
                </Button>
              )
            }
          />
        </div>
      ) : (
        <>
          <p className="text-xs text-muted" aria-live="polite">
            {pluralise(list.data?.meta.total ?? items.length, 'announcement')}
            {debouncedSearch ? ` matching “${debouncedSearch}”` : ''} — pinned first, newest after.
          </p>
          <div className="space-y-3">
            {items.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
                variant="desk"
                busy={busy}
                onEdit={openEdit}
                onPublish={(target) =>
                  publish.mutate(target.id, { onSuccess: () => setLiveMessage(`“${target.title}” published to students.`) })
                }
                onArchive={(target) =>
                  archive.mutate(target.id, { onSuccess: () => setLiveMessage(`“${target.title}” archived.`) })
                }
                onDelete={(target) => setConfirming(target)}
              />
            ))}
          </div>
          {(list.data?.meta.total ?? 0) > PAGE_SIZE && (
            <Pagination
              page={list.data?.meta.page ?? page}
              pageSize={list.data?.meta.pageSize ?? PAGE_SIZE}
              total={list.data?.meta.total ?? 0}
              onChange={setPage}
            />
          )}
        </>
      )}

      <AnnouncementComposer
        open={composerOpen}
        initial={editing}
        onClose={() => setComposerOpen(false)}
        onSaved={setLiveMessage}
      />

      <ConfirmDialog
        open={Boolean(confirming)}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (!confirming) return;
          const target = confirming;
          remove.mutate(target.id, {
            onSuccess: () => {
              setLiveMessage(`“${target.title}” deleted. Undo is available in the toast.`);
              setConfirming(null);
            },
          });
        }}
        title="Delete this announcement?"
        message={
          <>
            <strong className="text-ink">“{confirming?.title}”</strong> will be removed from the board. This is a soft
            delete — the undo action in the toast that follows restores it exactly as it was.
          </>
        }
        confirmLabel="Delete"
        loading={remove.isPending}
      />
    </div>
  );
}
