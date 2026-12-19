import * as React from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('cd-card', className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
  icon,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-brand-50 text-brand-600 [&_svg]:size-4.5">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-sm leading-snug text-muted">{description}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-center justify-between gap-3 border-t border-line bg-canvas/60 px-5 py-3', className)} {...props} />;
}

/** Headline number tile used across the dashboards. */
export function StatCard({
  label,
  value,
  delta,
  icon,
  tone = 'brand',
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  delta?: { value: string; positive?: boolean } | null;
  icon?: React.ReactNode;
  tone?: 'brand' | 'accent' | 'warn' | 'danger' | 'violet' | 'slate';
  hint?: string;
  className?: string;
}) {
  const tones: Record<string, string> = {
    brand: 'bg-brand-50 text-brand-600',
    accent: 'bg-success-soft text-accent-600',
    warn: 'bg-warn-soft text-[#92600A]',
    danger: 'bg-danger-soft text-danger',
    violet: 'bg-violet-soft text-violet',
    slate: 'bg-slate-soft text-slate',
  };
  return (
    <div className={cn('cd-card group relative overflow-hidden p-5 transition-shadow hover:shadow-md', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-semibold leading-none text-brand-950 tabular-nums">{value}</p>
          {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
        </div>
        {icon && (
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-control transition-transform group-hover:scale-105 [&_svg]:size-5', tones[tone])}>
            {icon}
          </span>
        )}
      </div>
      {delta && (
        <p className={cn('mt-3 inline-flex items-center gap-1 text-xs font-semibold', delta.positive ? 'text-accent-600' : 'text-danger')}>
          {delta.value}
        </p>
      )}
    </div>
  );
}
