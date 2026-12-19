// Not a client module: it uses no browser-only API, so server components can
// render it directly. Marking it 'use client' would turn every export into a
// client reference that cannot be called during prerender.
import * as React from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  value: string;
  label: React.ReactNode;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
}

/** Underline tab strip. Use for status filters and settings sections. */
export function Tabs({
  items,
  value,
  onChange,
  className,
  size = 'md',
}: {
  items: TabItem[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={cn('flex items-center gap-1 overflow-x-auto border-b border-line no-scrollbar', className)} role="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 font-medium transition-colors duration-150 disabled:opacity-40',
              size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm',
              active
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-muted hover:border-line-strong hover:text-ink-soft',
            )}
          >
            {item.icon && <span className="[&_svg]:size-4">{item.icon}</span>}
            {item.label}
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'rounded-pill px-1.5 py-px text-2xs font-semibold tabular-nums',
                  active ? 'bg-brand-100 text-brand-700' : 'bg-canvas text-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Segmented control — for view density or short mutually exclusive choices. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center gap-0.5 rounded-control bg-canvas p-0.5 ring-1 ring-inset ring-line', className)} role="group">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={opt.value === value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'rounded-[8px] px-3 py-1.5 text-xs font-medium transition-all duration-150',
            opt.value === value ? 'bg-surface text-brand-700 shadow-sm' : 'text-muted hover:text-ink-soft',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
