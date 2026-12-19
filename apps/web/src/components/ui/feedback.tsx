import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './button';

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label ?? 'Loading'} className={cn('inline-flex items-center gap-2 text-muted', className)}>
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label && <span className="text-sm">{label}</span>}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('cd-skeleton', className)} aria-hidden />;
}

/** Table-shaped loading state so the layout does not jump when data lands. */
export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-line" aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-5 py-3.5">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className={cn('h-3.5', c === 0 ? 'w-1/3' : c === cols - 1 ? 'ml-auto w-16' : 'w-20')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  secondaryAction,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  message?: React.ReactNode;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      {icon && (
        <span className="mb-4 flex size-14 items-center justify-center rounded-card bg-brand-50 text-brand-400 ring-1 ring-inset ring-brand-100 [&_svg]:size-7">
          {icon}
        </span>
      )}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {message && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{message}</p>}
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: React.ReactNode;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <span className="mb-4 flex size-14 items-center justify-center rounded-card bg-danger-soft text-danger ring-1 ring-inset ring-danger/20">
        <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {message && <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Inline alert banner. */
export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: 'info' | 'success' | 'warn' | 'danger';
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const tones = {
    info: 'border-info/25 bg-info-soft/60 text-brand-900',
    success: 'border-accent/25 bg-success-soft/60 text-accent-700',
    warn: 'border-warn/30 bg-warn-soft/60 text-[#92600A]',
    danger: 'border-danger/25 bg-danger-soft/60 text-danger',
  };
  return (
    <div className={cn('flex items-start justify-between gap-4 rounded-control border px-4 py-3', tones[tone], className)} role={tone === 'danger' ? 'alert' : 'status'}>
      <div className="min-w-0 text-sm leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'opacity-90')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Avatar({
  firstName,
  lastName,
  src,
  size = 'md',
  className,
}: {
  firstName?: string | null;
  lastName?: string | null;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = { xs: 'size-6 text-2xs', sm: 'size-8 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-base' };
  const text = ((firstName?.[0] ?? '') + (lastName?.[0] ?? '')).toUpperCase() || '?';
  // Deterministic colour per person so a queue is visually scannable.
  const seed = ((firstName ?? '') + (lastName ?? '')).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const palette = ['bg-brand-100 text-brand-800', 'bg-accent-100 text-accent-700', 'bg-violet-soft text-violet', 'bg-warn-soft text-[#92600A]', 'bg-info-soft text-info'];

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className={cn('shrink-0 rounded-pill object-cover ring-1 ring-inset ring-line', sizes[size], className)} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn('flex shrink-0 select-none items-center justify-center rounded-pill font-semibold ring-1 ring-inset ring-black/5', sizes[size], palette[seed % palette.length], className)}
    >
      {text}
    </span>
  );
}
