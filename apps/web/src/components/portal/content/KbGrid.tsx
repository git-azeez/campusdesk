'use client';

/**
 * Knowledge-base board: search, category filter, sort, pagination and the
 * staff create/edit entry point. Students see published articles only (the API
 * enforces it); staff also see drafts, marked as such on the card.
 */
import * as React from 'react';
import { BookOpen, Plus, Search, X } from 'lucide-react';
import { Button, EmptyState, Input, Pagination, SegmentedControl, Select, Skeleton } from '@/components/ui';
import { ErrorBlock } from '@/components/portal/State';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { isDeskRole } from '@/lib/portal/nav';
import { pluralise } from '@/lib/format';
import { useCategories, useKbArticles } from '@/lib/api/hooks';
import type { KnowledgeArticle } from '@/lib/api/types';
import { KbArticleCard } from './KbArticleCard';
import { KbArticleForm } from './KbArticleForm';
import { sortKbArticles, type KbSort } from './logic';

const PAGE_SIZE = 12;

const SORT_LABEL: Record<KbSort, string> = {
  updated: 'Recently updated',
  views: 'Most read',
  title: 'A–Z',
};

function GridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="cd-card space-y-2.5 p-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function KbGrid({ role }: { role: Parameters<typeof isDeskRole>[0] }) {
  const staff = isDeskRole(role);

  const [search, setSearch] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [sort, setSort] = React.useState<KbSort>('updated');
  const [page, setPage] = React.useState(1);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<KnowledgeArticle | null>(null);
  const [liveMessage, setLiveMessage] = React.useState('');

  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryId]);

  const { data: categories = [] } = useCategories();
  const list = useKbArticles({
    search: debouncedSearch || undefined,
    categoryId: categoryId || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const items = React.useMemo(() => sortKbArticles(list.data?.data ?? [], sort), [list.data, sort]);
  const activeCategory = categories.find((category) => category.id === categoryId);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Input
            id="kb-search"
            type="search"
            aria-label="Search knowledge-base articles"
            placeholder="Search the knowledge base…"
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

        <div className="w-full sm:w-52">
          <Select
            id="kb-category"
            aria-label="Filter by category"
            value={categoryId}
            placeholder="All categories"
            onChange={(event) => setCategoryId(event.target.value)}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </div>

        <SegmentedControl
          options={(Object.keys(SORT_LABEL) as KbSort[]).map((value) => ({ value, label: SORT_LABEL[value] }))}
          value={sort}
          onChange={(next) => setSort(next as KbSort)}
          className="shrink-0 self-start lg:self-auto"
        />

        {staff && (
          <Button size="sm" onClick={openCreate} className="shrink-0 lg:ml-auto">
            <Plus aria-hidden />
            New article
          </Button>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>

      {list.isLoading ? (
        <>
          <span className="sr-only" role="status">Loading articles…</span>
          <GridSkeleton />
        </>
      ) : list.isError ? (
        <div className="cd-card">
          <ErrorBlock error={list.error} onRetry={() => void list.refetch()} />
        </div>
      ) : items.length === 0 ? (
        <div className="cd-card">
          <EmptyState
            icon={<BookOpen />}
            title={debouncedSearch || categoryId ? 'No articles match those filters' : 'The knowledge base is empty'}
            message={
              debouncedSearch || categoryId
                ? `Nothing matches${debouncedSearch ? ` “${debouncedSearch}”` : ''}${activeCategory ? ` in ${activeCategory.name}` : ''}. Try a shorter phrase or clear the filters.`
                : staff
                  ? 'Write the article you wish existed. Every deflected query starts with someone writing down the answer once, properly.'
                  : 'Your institution has not published any self-service articles yet. Until then, raise a ticket and the service desk will answer.'
            }
            action={
              debouncedSearch || categoryId ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setCategoryId('');
                  }}
                >
                  Clear filters
                </Button>
              ) : staff ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus aria-hidden />
                  New article
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <p className="text-xs text-muted" aria-live="polite">
            {pluralise(list.data?.meta.total ?? items.length, 'article')}
            {activeCategory ? ` in ${activeCategory.name}` : ''}
            {debouncedSearch ? ` matching “${debouncedSearch}”` : ''} — {SORT_LABEL[sort].toLowerCase()}.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((article) => (
              <KbArticleCard key={article.id} article={article} staff={staff} />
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

      {staff && (
        <KbArticleForm
          open={formOpen}
          initial={editing}
          onClose={() => setFormOpen(false)}
          onSaved={setLiveMessage}
        />
      )}
    </div>
  );
}

/** Re-exported so the detail page can offer staff the same edit form. */
export { KbArticleForm };
export type { KnowledgeArticle };
