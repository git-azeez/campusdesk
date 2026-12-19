'use client';

/**
 * Student experience for /app/announcements.
 *
 * Published-only (enforced by the API), pinned first then newest, with an
 * unread/read distinction tracked locally — the contract has no per-student
 * read state for announcements, so reading an announcement stores its id in
 * localStorage and the badge clears the moment the detail page is opened.
 */
import * as React from 'react';
import { Megaphone, Search, X } from 'lucide-react';
import { Button, EmptyState, Input, Pagination, SegmentedControl } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { useDebouncedValue, readLocalStorage, writeLocalStorage } from '@/lib/portal/hooks';
import { pluralise } from '@/lib/format';
import { useAnnouncements } from '@/lib/api/hooks';
import { AnnouncementCard } from './AnnouncementCard';
import {
  ANNOUNCEMENT_READ_KEY,
  parseReadIds,
  sortAnnouncements,
  unreadAnnouncements,
  type AnnouncementSort,
} from './logic';

const PAGE_SIZE = 10;

export function StudentAnnouncements() {
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState<'pinned' | 'newest'>('pinned');
  const [page, setPage] = React.useState(1);
  const [readIds, setReadIds] = React.useState<string[]>([]);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort]);

  React.useEffect(() => {
    setReadIds(parseReadIds(readLocalStorage<unknown>(ANNOUNCEMENT_READ_KEY)));
  }, []);

  const list = useAnnouncements({
    status: 'PUBLISHED',
    search: debouncedSearch || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const items = React.useMemo(
    () => sortAnnouncements(list.data?.data ?? [], sort as AnnouncementSort),
    [list.data, sort],
  );
  const unreadOnPage = unreadAnnouncements(items, readIds).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Input
            id="announcements-search"
            type="search"
            aria-label="Search published announcements"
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
        <SegmentedControl
          options={[
            { value: 'pinned', label: 'Pinned first' },
            { value: 'newest', label: 'Newest' },
          ]}
          value={sort}
          onChange={(next) => setSort(next as 'pinned' | 'newest')}
          className="shrink-0 self-start sm:self-auto"
        />
      </div>

      {/* Read/unread summary for assistive tech. */}
      <p className="sr-only" role="status" aria-live="polite">
        {list.data ? `${unreadOnPage} unread on this page` : ''}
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
            title={debouncedSearch ? 'No announcements match that search' : 'The board is quiet'}
            message={
              debouncedSearch
                ? `Nothing published matches “${debouncedSearch}”. Try a shorter phrase, or clear the search to see everything.`
                : 'Your institution has not published any announcements yet. Results dates, exam timetables and deadline changes will appear here the moment they are announced.'
            }
            action={
              debouncedSearch ? (
                <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <p className="text-xs text-muted">
            {pluralise(list.data?.meta.total ?? items.length, 'announcement')}
            {debouncedSearch ? ` matching “${debouncedSearch}”` : ''}
            {unreadOnPage > 0 ? ` · ${pluralise(unreadOnPage, 'unread')}` : ' · all read'}
          </p>
          <div className="space-y-3">
            {items.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
                variant="student"
                unread={!readIds.includes(announcement.id)}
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
    </div>
  );
}

/** Shared helper so the detail page marks an announcement read the same way. */
export function rememberAnnouncementRead(id: string): void {
  const current = parseReadIds(readLocalStorage<unknown>(ANNOUNCEMENT_READ_KEY));
  if (current.includes(id)) return;
  writeLocalStorage(ANNOUNCEMENT_READ_KEY, [...current, id].slice(-300));
}
