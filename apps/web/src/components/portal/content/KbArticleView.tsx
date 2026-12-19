'use client';

/**
 * Knowledge-base article page: rendered through `PlainBody`, with related
 * reading from the same category, "did this help?" feedback (stored locally —
 * CONTRACT §3 has no feedback endpoint) and staff-only edit/delete with undo.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock, Eye, Pencil, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, Skeleton } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { PlainBody } from '@/components/portal/PlainBody';
import { ErrorBlock } from '@/components/portal/State';
import { cn } from '@/lib/cn';
import { formatDate, fullName, pluralise, truncate } from '@/lib/format';
import { readingTime } from '@/lib/portal/plainBody';
import { isDeskRole } from '@/lib/portal/nav';
import { readLocalStorage, writeLocalStorage } from '@/lib/portal/hooks';
import { useDeleteKbArticle, useKbArticle, useKbArticles } from '@/lib/api/hooks';
import type { Role } from '@/lib/api/types';
import { KbArticleForm } from './KbArticleForm';
import { kbFeedbackKey, relatedArticles } from './logic';

export function KbArticleView({ slug, role }: { slug: string; role: Role | undefined }) {
  const router = useRouter();
  const staff = isDeskRole(role);

  const article = useKbArticle(slug);
  const remove = useDeleteKbArticle();
  const [formOpen, setFormOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [liveMessage, setLiveMessage] = React.useState('');

  // "Did this help?" — per-article, per-browser. No endpoint exists for it yet.
  const [feedback, setFeedback] = React.useState<'yes' | 'no' | null>(null);
  React.useEffect(() => {
    const stored = readLocalStorage<'yes' | 'no'>(kbFeedbackKey(slug));
    setFeedback(stored === 'yes' || stored === 'no' ? stored : null);
  }, [slug]);

  const vote = (value: 'yes' | 'no') => {
    setFeedback(value);
    writeLocalStorage(kbFeedbackKey(slug), value);
    setLiveMessage(value === 'yes' ? 'Thanks — this article is helping.' : 'Thanks — the desk will review this article.');
  };

  // Related reading: same category first, then the most-read across the rest.
  const categoryId = article.data?.category?.id;
  const inCategory = useKbArticles({ categoryId, pageSize: 6 }, { enabled: Boolean(categoryId) });
  const fallback = useKbArticles({ pageSize: 6 }, { enabled: Boolean(article.data) && !categoryId });
  const relatedSource = (categoryId ? inCategory.data?.data : fallback.data?.data) ?? [];
  const related = article.data ? relatedArticles(relatedSource, article.data, 4) : [];

  if (article.isLoading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <span className="sr-only">Loading article…</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (article.isError || !article.data) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={<span className="font-display">Article</span>}
          crumbs={[{ label: 'Knowledge base', href: '/app/kb' }, { label: 'Not available' }]}
        />
        <div className="cd-card">
          {article.isError ? (
            <ErrorBlock error={article.error} onRetry={() => void article.refetch()} />
          ) : (
            <EmptyState
              icon={<BookOpen />}
              title="We could not find that article"
              message="It may have been deleted, renamed, or unpublished since you last saw it. The knowledge base lists everything currently available to you."
              action={
                <Button variant="outline" size="sm" onClick={() => router.push('/app/kb')}>
                  Back to the knowledge base
                </Button>
              }
            />
          )}
        </div>
      </div>
    );
  }

  const current = article.data;

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[{ label: 'Knowledge base', href: '/app/kb' }, { label: truncate(current.title, 40) }]}
        title={<span className="font-display">{current.title}</span>}
        actions={
          staff ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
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
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {current.category ? (
            <Badge tone="brand" size="sm">
              <BookOpen aria-hidden />
              {current.category.name}
            </Badge>
          ) : (
            <Badge tone="neutral" size="sm">
              General
            </Badge>
          )}
          {staff && !current.isPublished && (
            <Badge tone="neutral" size="sm">
              Draft — students cannot see this
            </Badge>
          )}
          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" aria-hidden />
            {pluralise(current.views, 'view')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {readingTime(current.body)} min read
          </span>
          <span>Updated {formatDate(current.updatedAt)}</span>
          <span className="inline-flex items-center gap-1.5">
            <Avatar firstName={current.author?.firstName} lastName={current.author?.lastName} size="xs" />
            {fullName(current.author)}
          </span>
        </div>
      </PageHeader>

      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>

      <article className="cd-card px-5 py-5 sm:px-6">
        <PlainBody body={current.body} />

        <footer className="mt-6 border-t border-line pt-4">
          {feedback ? (
            <p className="flex items-center gap-2 text-sm text-accent-700">
              <CheckCircle2 className="size-4 shrink-0 text-accent-600" aria-hidden />
              {feedback === 'yes'
                ? 'Thanks — glad this helped. If your situation differs, raise a ticket and quote this article.'
                : 'Thanks for the honest answer. The desk reviews articles marked unhelpful and rewrites them.'}
              <button
                type="button"
                className="cd-link ml-auto text-xs"
                onClick={() => {
                  setFeedback(null);
                  writeLocalStorage(kbFeedbackKey(current.slug), null);
                }}
              >
                Change my answer
              </button>
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-medium text-ink" id="kb-feedback-label">
                Did this article answer your question?
              </p>
              <div className="flex items-center gap-2" role="group" aria-labelledby="kb-feedback-label">
                <Button variant="outline" size="sm" onClick={() => vote('yes')}>
                  <ThumbsUp aria-hidden />
                  Yes, it helped
                </Button>
                <Button variant="outline" size="sm" onClick={() => vote('no')}>
                  <ThumbsDown aria-hidden />
                  No, I still need help
                </Button>
              </div>
            </div>
          )}
        </footer>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="kb-related-heading">
          <h2 id="kb-related-heading" className="text-sm font-semibold uppercase tracking-[0.08em] text-muted">
            Related reading
          </h2>
          <ul className="mt-2.5 grid gap-3 sm:grid-cols-2">
            {related.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/app/kb/${item.slug}`}
                  className={cn(
                    'cd-card block px-4 py-3 transition-shadow hover:shadow-md',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  )}
                >
                  <span className="flex items-center gap-2">
                    {item.category && (
                      <Badge tone="brand" size="sm">
                        {item.category.name}
                      </Badge>
                    )}
                    <span className="ml-auto text-2xs text-muted">{pluralise(item.views, 'view')}</span>
                  </span>
                  <span className="mt-1.5 block text-sm font-semibold text-ink group-hover:text-brand-700">
                    {item.title}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted">
                    {item.excerpt?.trim() || truncate(item.body.replace(/[#*\n]+/g, ' ').trim(), 120)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Button variant="ghost" size="sm" onClick={() => router.push('/app/kb')}>
        ← Back to the knowledge base
      </Button>

      {staff && (
        <>
          <KbArticleForm
            open={formOpen}
            initial={current}
            onClose={() => setFormOpen(false)}
            onSaved={(message) => {
              setLiveMessage(`${message}.`);
              void article.refetch();
            }}
          />
          <ConfirmDialog
            open={confirming}
            onClose={() => setConfirming(false)}
            onConfirm={() =>
              remove.mutate(current.id, {
                onSuccess: () => {
                  setConfirming(false);
                  router.push('/app/kb');
                },
              })
            }
            title="Delete this article?"
            message={
              <>
                <strong className="text-ink">“{current.title}”</strong> will stop appearing in the knowledge base. This
                is a soft delete — the undo action in the toast that follows restores it exactly as it was.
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
