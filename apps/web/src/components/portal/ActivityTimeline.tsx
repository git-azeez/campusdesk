'use client';

/**
 * Activity timeline for a ticket: every `TicketEvent` the API recorded, in
 * chronological order, as a single readable sentence each (see
 * `lib/portal/ticketEvents.ts`).
 */
import * as React from 'react';
import {
  ArrowRightLeft,
  Clock,
  Flag,
  MessageSquare,
  Paperclip,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import { timeAgo } from '@/lib/format';
import { classifyEvent, describeEvent } from '@/lib/portal/ticketEvents';
import type { TicketEvent } from '@/lib/api/types';
import { cn } from '@/lib/cn';

const ICONS = {
  created: Plus,
  status: ArrowRightLeft,
  priority: Flag,
  assigned: ArrowRightLeft,
  unassigned: ArrowRightLeft,
  comment: MessageSquare,
  rating: Star,
  attachment: Paperclip,
  restored: RotateCcw,
  deleted: Trash2,
  sla: Clock,
  other: Clock,
} as const;

const TONES: Record<string, string> = {
  created: 'bg-brand-50 text-brand-600',
  status: 'bg-info-soft text-info',
  priority: 'bg-warn-soft text-[#92600A]',
  assigned: 'bg-violet-soft text-violet',
  unassigned: 'bg-slate-soft text-slate',
  comment: 'bg-canvas text-muted',
  rating: 'bg-success-soft text-accent-700',
  attachment: 'bg-canvas text-muted',
  restored: 'bg-success-soft text-accent-700',
  deleted: 'bg-danger-soft text-danger',
  sla: 'bg-danger-soft text-danger',
  other: 'bg-canvas text-muted',
};

export function ActivityTimeline({ events, className }: { events?: TicketEvent[] | null; className?: string }) {
  const ordered = React.useMemo(() => {
    const list = [...(events ?? [])];
    list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return list;
  }, [events]);

  if (ordered.length === 0) {
    return (
      <p className={cn('text-sm text-muted', className)}>
        No activity recorded yet. Status changes, assignments and replies appear here.
      </p>
    );
  }

  return (
    <ol className={cn('space-y-0', className)}>
      {ordered.map((event, index) => {
        const kind = classifyEvent(event.type);
        const Icon = ICONS[kind];
        const last = index === ordered.length - 1;
        return (
          <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && <span className="absolute left-[13px] top-7 h-full w-px bg-line" aria-hidden />}
            <span
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-pill ring-1 ring-inset ring-line [&_svg]:size-3.5',
                TONES[kind],
              )}
              aria-hidden
            >
              <Icon />
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="block text-sm leading-snug text-ink-soft">{describeEvent(event)}</span>
              <span className="mt-0.5 block text-2xs text-muted-soft">
                <time dateTime={event.createdAt}>{timeAgo(event.createdAt)}</time>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
