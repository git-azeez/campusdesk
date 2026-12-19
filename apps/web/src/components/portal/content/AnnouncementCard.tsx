'use client';

/**
 * One announcement as a card. Two variants:
 *  - `student`: published-only, unread emphasis, title links to the detail page
 *  - `desk`: status badge plus publish/archive/edit/delete actions
 */
import * as React from 'react';
import Link from 'next/link';
import { Archive, CalendarClock, Pencil, Pin, Send, Trash2, Users } from 'lucide-react';
import { Avatar, Badge, Button, IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDate, fullName } from '@/lib/format';
import { plainExcerpt } from '@/lib/portal/plainBody';
import {
  ANNOUNCEMENT_STATUS_LABEL,
  ANNOUNCEMENT_STATUS_TONE,
  audienceLabel,
  isExpired,
} from './logic';
import type { Announcement } from '@/lib/api/types';

export interface AnnouncementCardProps {
  announcement: Announcement;
  variant: 'student' | 'desk';
  unread?: boolean;
  onEdit?: (announcement: Announcement) => void;
  onPublish?: (announcement: Announcement) => void;
  onArchive?: (announcement: Announcement) => void;
  onDelete?: (announcement: Announcement) => void;
  busy?: boolean;
  className?: string;
}

export function AnnouncementCard({
  announcement,
  variant,
  unread = false,
  onEdit,
  onPublish,
  onArchive,
  onDelete,
  busy = false,
  className,
}: AnnouncementCardProps) {
  const student = variant === 'student';
  const expired = isExpired(announcement);
  const pinned = announcement.isPinned;

  const title = (
    <span
      className={cn(
        'text-ink group-hover:text-brand-700',
        student && unread ? 'font-semibold' : 'font-medium',
      )}
    >
      {pinned && (
        <Badge tone="brand" size="sm" className="mr-2 align-middle">
          <Pin aria-hidden />
          Pinned
        </Badge>
      )}
      {announcement.title}
    </span>
  );

  return (
    <article
      className={cn(
        'cd-card relative transition-shadow hover:shadow-md',
        student && unread && 'border-l-[3px] border-l-brand-500',
        className,
      )}
      aria-label={announcement.title}
    >
      <div className="px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center gap-2">
          {student ? (
            unread ? (
              <Badge tone="brand" size="sm">
                <span className="size-1.5 rounded-pill bg-current" aria-hidden />
                New
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                Read
              </Badge>
            )
          ) : (
            <Badge tone={ANNOUNCEMENT_STATUS_TONE[announcement.status]} size="sm">
              {ANNOUNCEMENT_STATUS_LABEL[announcement.status]}
            </Badge>
          )}
          {expired && (
            <Badge tone="neutral" size="sm">
              <CalendarClock aria-hidden />
              Expired {formatDate(announcement.expiresAt)}
            </Badge>
          )}
          {!student && announcement.department?.name && announcement.audience === 'DEPARTMENT' && (
            <Badge tone="neutral" size="sm">
              <Users aria-hidden />
              {announcement.department.name}
            </Badge>
          )}
        </div>

        <h2 className="mt-2 text-[0.95rem] leading-snug">
          <Link
            href={`/app/announcements/${announcement.id}`}
            className="group block rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {title}
          </Link>
        </h2>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{plainExcerpt(announcement.body, 160)}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Avatar
              firstName={announcement.author?.firstName}
              lastName={announcement.author?.lastName}
              src={announcement.author?.avatarUrl}
              size="xs"
            />
            {fullName(announcement.author)}
          </span>
          <span aria-hidden>·</span>
          <time dateTime={announcement.publishedAt ?? announcement.createdAt}>
            {announcement.publishedAt
              ? `Published ${formatDate(announcement.publishedAt)}`
              : `Drafted ${formatDate(announcement.createdAt)}`}
          </time>
          <span aria-hidden>·</span>
          <span>{audienceLabel(announcement)}</span>
          {announcement.expiresAt && !expired && (
            <>
              <span aria-hidden>·</span>
              <span>Until {formatDate(announcement.expiresAt)}</span>
            </>
          )}
        </div>
      </div>

      {!student && (onEdit || onPublish || onArchive || onDelete) && (
        <footer className="flex flex-wrap items-center justify-end gap-1.5 border-t border-line bg-canvas/60 px-4 py-2.5 sm:px-5">
          {announcement.status === 'DRAFT' && onPublish && (
            <Button variant="accent" size="xs" disabled={busy} onClick={() => onPublish(announcement)}>
              <Send aria-hidden />
              Publish
            </Button>
          )}
          {announcement.status === 'PUBLISHED' && onArchive && (
            <Button variant="outline" size="xs" disabled={busy} onClick={() => onArchive(announcement)}>
              <Archive aria-hidden />
              Archive
            </Button>
          )}
          {onEdit && (
            <IconButton label={`Edit ${announcement.title}`} size="iconSm" variant="ghost" disabled={busy} onClick={() => onEdit(announcement)}>
              <Pencil />
            </IconButton>
          )}
          {onDelete && (
            <IconButton label={`Delete ${announcement.title}`} size="iconSm" variant="ghost" disabled={busy} className="hover:bg-danger-soft hover:text-danger" onClick={() => onDelete(announcement)}>
              <Trash2 />
            </IconButton>
          )}
        </footer>
      )}
    </article>
  );
}
