import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { PRIORITY_LABEL, PRIORITY_TONE, STATUS_LABEL, STATUS_TONE } from '@/lib/format';
import type { TicketPriority, TicketStatus } from '@/lib/api/types';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold transition-colors [&_svg]:size-3',
  {
    variants: {
      tone: {
        neutral: 'border-line-strong bg-canvas text-muted',
        brand: 'border-brand-200 bg-brand-50 text-brand-700',
        accent: 'border-accent/25 bg-success-soft text-accent-700',
        warn: 'border-warn/30 bg-warn-soft text-[#92600A]',
        danger: 'border-danger/25 bg-danger-soft text-danger',
        info: 'border-info/25 bg-info-soft text-info',
        violet: 'border-violet/25 bg-violet-soft text-violet',
        dark: 'border-brand-900 bg-brand-950 text-white',
      },
      size: {
        sm: 'px-2 py-px text-2xs',
        md: 'px-2.5 py-0.5 text-xs',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />;
}

/** Dot + label, used for ticket status. */
export function StatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold', STATUS_TONE[status], className)}>
      <span className="size-1.5 rounded-pill bg-current opacity-80" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: TicketPriority; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide', PRIORITY_TONE[priority], className)}>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

export function Dot({ className }: { className?: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-pill', className)} aria-hidden />;
}

/** Small pill used for tags on tickets. */
export function Tag({ children, onRemove }: { children: React.ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-canvas px-2.5 py-1 text-xs font-medium text-muted ring-1 ring-inset ring-line">
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove tag"
          className="-mr-1 rounded-pill p-0.5 text-muted-soft transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M2 2l8 8M10 2l-8 8" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </span>
  );
}
