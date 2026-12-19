'use client';

/** One knowledge-base article as a grid card: excerpt, category, views, age. */
import * as React from 'react';
import Link from 'next/link';
import { BookOpen, Clock, Eye } from 'lucide-react';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/format';
import { plainExcerpt, readingTime } from '@/lib/portal/plainBody';
import type { KnowledgeArticle } from '@/lib/api/types';

export function KbArticleCard({
  article,
  staff = false,
  className,
}: {
  article: KnowledgeArticle;
  /** Staff also see unpublished drafts and get a Draft badge. */
  staff?: boolean;
  className?: string;
}) {
  const excerpt = article.excerpt?.trim() || plainExcerpt(article.body, 150);

  return (
    <article
      className={cn(
        'cd-card group flex h-full flex-col transition-shadow hover:shadow-md',
        staff && !article.isPublished && 'border-dashed',
        className,
      )}
    >
      <div className="flex flex-1 flex-col px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {article.category ? (
            <Badge tone="brand" size="sm">
              <BookOpen aria-hidden />
              {article.category.name}
            </Badge>
          ) : (
            <Badge tone="neutral" size="sm">
              General
            </Badge>
          )}
          {staff && !article.isPublished && (
            <Badge tone="neutral" size="sm">
              Draft
            </Badge>
          )}
        </div>

        <h2 className="mt-2.5 text-[0.95rem] font-semibold leading-snug text-ink">
          <Link
            href={`/app/kb/${article.slug}`}
            className="rounded-[4px] group-hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {article.title}
          </Link>
        </h2>

        <p className="mt-1.5 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">{excerpt}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-2xs text-muted">
          <span className="inline-flex items-center gap-1" title={`${article.views} views`}>
            <Eye className="size-3" aria-hidden />
            {article.views.toLocaleString('en-GB')} {article.views === 1 ? 'view' : 'views'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" aria-hidden />
            {readingTime(article.body)} min read
          </span>
          <time className="ml-auto" dateTime={article.updatedAt}>
            Updated {timeAgo(article.updatedAt)}
          </time>
        </div>
      </div>
    </article>
  );
}
