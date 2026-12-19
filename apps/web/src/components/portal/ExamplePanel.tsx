'use client';

/**
 * Dismissible worked example.
 *
 * Every major area of the portal carries one of these so the product teaches
 * itself: a model ticket beside a weak one on the new-ticket form, a model
 * announcement, a model KB article, and a guide to reading the SLA chart.
 * Dismissal is remembered per-example in localStorage; the panel collapses to a
 * single line rather than disappearing, so it can be brought back.
 */
import * as React from 'react';
import { BookOpenCheck, ChevronDown, Lightbulb, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { Badge, Button, IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { readLocalStorage, writeLocalStorage } from '@/lib/portal/hooks';
import { EXAMPLES, type WorkedExample } from '@/lib/portal/examples';
import { PlainBody } from './PlainBody';

function storageKey(id: string) {
  return `campusdesk.example.dismissed.${id}`;
}

export function ExamplePanel({
  example,
  className,
  defaultOpen = false,
}: {
  example: keyof typeof EXAMPLES | string;
  className?: string;
  /** Render expanded on first visit (used on the new-ticket form). */
  defaultOpen?: boolean;
}) {
  const content: WorkedExample | undefined = EXAMPLES[example];
  const [mounted, setMounted] = React.useState(false);
  const [open, setOpen] = React.useState(defaultOpen);

  React.useEffect(() => {
    setMounted(true);
    if (!content) return;
    const dismissed = readLocalStorage<boolean>(storageKey(content.id));
    if (dismissed) setOpen(false);
  }, [content]);

  if (!content) return null;

  const dismiss = () => {
    setOpen(false);
    writeLocalStorage(storageKey(content.id), true);
  };

  const restore = () => {
    setOpen(true);
    writeLocalStorage(storageKey(content.id), false);
  };

  if (!open) {
    return (
      <div className={cn('cd-card flex items-center justify-between gap-3 px-4 py-2.5', className)}>
        <p className="flex min-w-0 items-center gap-2 text-sm text-muted">
          <Lightbulb className="size-4 shrink-0 text-warn" aria-hidden />
          <span className="truncate">Worked example hidden — {content.title}</span>
        </p>
        <Button variant="ghost" size="xs" onClick={restore}>
          Show
          <ChevronDown />
        </Button>
      </div>
    );
  }

  return (
    <section
      className={cn('cd-card overflow-hidden border-brand-200 bg-brand-50/40', className)}
      aria-labelledby={`example-${content.id}-title`}
    >
      <header className="flex items-start justify-between gap-4 border-b border-brand-100 bg-brand-50/70 px-5 py-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.14em] text-brand-600">
            <Lightbulb className="size-3.5" aria-hidden />
            {content.kicker}
          </p>
          <h2 id={`example-${content.id}-title`} className="mt-1 text-base font-semibold text-brand-950">
            {content.title}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton label="Hide this example" size="iconSm" variant="ghost" onClick={dismiss}>
            <X />
          </IconButton>
        </div>
      </header>

      <div className="space-y-5 px-5 py-4">
        <p className="text-sm leading-relaxed text-ink-soft">{content.intro}</p>

        {content.comparison && (
          <div className="grid gap-4 lg:grid-cols-2">
            <ComparisonColumn
              tone="good"
              label={content.comparison.goodLabel}
              title={content.comparison.goodTitle}
              points={content.comparison.goodBody}
            />
            <ComparisonColumn
              tone="bad"
              label={content.comparison.badLabel}
              title={content.comparison.badTitle}
              points={content.comparison.badBody}
            />
          </div>
        )}

        {content.sample && (
          <div className="rounded-card border border-line bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                <BookOpenCheck className="size-3.5 text-brand-500" aria-hidden />
                {content.sample.label}
              </p>
              {content.sample.meta && <p className="text-2xs text-muted-soft">{content.sample.meta}</p>}
            </div>
            <div className="px-4 py-4">
              <h3 className="text-base font-semibold text-ink">{content.sample.title}</h3>
              <div className="mt-3 border-t border-line pt-3">
                <PlainBody body={content.sample.body} />
              </div>
            </div>
          </div>
        )}

        <div className="rounded-card border border-line bg-surface/80 px-4 py-4">
          <h3 className="text-sm font-semibold text-ink">{content.takeaways.heading}</h3>
          <ul className="mt-2.5 space-y-2">
            {content.takeaways.points.map((point) => (
              <li key={point} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-pill bg-brand-400" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Live region: hiding/showing the panel is otherwise invisible to AT. */}
      <p className="sr-only" role="status" aria-live="polite">
        {mounted ? (open ? 'Worked example shown' : 'Worked example hidden') : ''}
      </p>
    </section>
  );
}

function ComparisonColumn({
  tone,
  label,
  title,
  points,
}: {
  tone: 'good' | 'bad';
  label: string;
  title: string;
  points: string[];
}) {
  const good = tone === 'good';
  return (
    <div
      className={cn(
        'flex h-full flex-col rounded-card border bg-surface p-4 shadow-sm',
        good ? 'border-accent/30' : 'border-danger/25',
      )}
    >
      <Badge tone={good ? 'accent' : 'danger'} size="sm" className="self-start">
        {good ? <ThumbsUp aria-hidden /> : <ThumbsDown aria-hidden />}
        {label}
      </Badge>
      <h3 className={cn('mt-3 text-sm font-semibold leading-snug', good ? 'text-accent-700' : 'text-danger')}>{title}</h3>
      <ul className="mt-3 space-y-2 border-t border-line pt-3">
        {points.map((point) => (
          <li key={point} className="flex gap-2.5 text-sm leading-relaxed text-muted">
            <span
              className={cn('mt-1.5 size-1.5 shrink-0 rounded-pill', good ? 'bg-accent-400' : 'bg-danger/60')}
              aria-hidden
            />
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}
