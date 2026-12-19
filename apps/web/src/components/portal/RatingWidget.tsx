'use client';

/**
 * Ticket rating.
 *
 * `StarRating` is the read-only display used in lists and on a rated ticket.
 * `RatingWidget` is the interactive form offered to the student once a ticket is
 * resolved: a real radiogroup (arrow-key navigable, labelled) plus an optional
 * comment, because "what went wrong" is the only part of a 3-star rating that is
 * actionable for a registry team.
 */
import * as React from 'react';
import { Star } from 'lucide-react';
import { Button, Field, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pluralise } from '@/lib/format';

const LABELS = ['Poor', 'Not great', 'Acceptable', 'Good', 'Excellent'];

export function StarRating({
  value,
  size = 'sm',
  className,
  showValue = true,
}: {
  value: number | null | undefined;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  showValue?: boolean;
}) {
  const rounded = Math.round(value ?? 0);
  const sizes = { xs: 'size-3', sm: 'size-3.5', md: 'size-5' };
  return (
    <span
      className={cn('inline-flex items-center gap-0.5', className)}
      role="img"
      aria-label={value ? `Rated ${value} out of 5` : 'Not rated yet'}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden
          className={cn(sizes[size], star <= rounded ? 'fill-warn text-warn' : 'text-line-strong')}
        />
      ))}
      {showValue && value ? <span className="ml-1 text-xs font-semibold text-ink-soft tabular-nums">{value.toFixed(1)}</span> : null}
    </span>
  );
}

export function RatingWidget({
  existingRating,
  existingComment,
  onSubmit,
  submitting,
  disabled,
}: {
  existingRating?: number | null;
  existingComment?: string | null;
  onSubmit: (rating: number, comment?: string) => void;
  submitting?: boolean;
  disabled?: boolean;
}) {
  const [rating, setRating] = React.useState<number>(existingRating ?? 0);
  const [comment, setComment] = React.useState<string>(existingComment ?? '');
  const [hovered, setHovered] = React.useState<number>(0);
  const groupId = React.useId();

  const readOnly = Boolean(existingRating);
  const preview = hovered || rating;

  if (readOnly) {
    return (
      <div className="rounded-control border border-line bg-canvas/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold text-ink">You rated this {existingRating} out of 5</p>
          <StarRating value={existingRating} size="sm" />
        </div>
        {existingComment && <p className="mt-2 text-sm leading-relaxed text-muted">“{existingComment}”</p>}
        <p className="mt-2 text-xs text-muted">Ratings are locked once submitted — reply on the ticket if you need to add anything.</p>
      </div>
    );
  }

  return (
    <form
      className="rounded-card border border-line bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (rating > 0) onSubmit(rating, comment.trim() || undefined);
      }}
    >
      <div
        id={groupId}
        role="radiogroup"
        aria-label="How well did we handle this ticket?"
        className="flex flex-wrap items-center gap-1"
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
            event.preventDefault();
            setRating((prev) => Math.min(5, prev + 1));
          }
          if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
            event.preventDefault();
            setRating((prev) => Math.max(1, prev - 1));
          }
        }}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= preview;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={rating === star}
              aria-label={`${star} of 5 — ${LABELS[star - 1]}`}
              disabled={disabled || submitting}
              onClick={() => setRating(star)}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              onFocus={() => setHovered(star)}
              onBlur={() => setHovered(0)}
              className={cn(
                'rounded-control p-1 transition-transform focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                active ? 'text-warn' : 'text-line-strong hover:text-warn/70',
                !disabled && 'hover:scale-110',
              )}
            >
              <Star className={cn('size-6', active && 'fill-current')} aria-hidden />
            </button>
          );
        })}
        <span className="ml-2 text-sm font-medium text-ink-soft" aria-live="polite">
          {preview ? LABELS[preview - 1] : 'Tap a star to rate'}
        </span>
      </div>

      <Field
        className="mt-4"
        label="Anything we should know? (optional)"
        hint="One sentence is enough — it is read by the team that handled your ticket."
        htmlFor={`${groupId}-comment`}
      >
        <Textarea
          id={`${groupId}-comment`}
          rows={3}
          maxLength={500}
          value={comment}
          disabled={disabled || submitting}
          onChange={(event) => setComment(event.target.value)}
          placeholder="e.g. The answer was right but it took four days to get there."
        />
      </Field>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{pluralise(comment.trim().length, 'character')} used</p>
        <Button type="submit" variant="primary" size="sm" loading={submitting} disabled={rating === 0 || disabled}>
          Submit rating
        </Button>
      </div>
    </form>
  );
}
