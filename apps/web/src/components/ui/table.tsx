// Not a client module: it uses no browser-only API, so server components can
// render it directly. Marking it 'use client' would turn every export into a
// client reference that cannot be called during prerender.
import * as React from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { IconButton } from './button';
import { TableSkeleton } from './feedback';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  /** Tailwind classes for the cell and header (width, alignment). */
  className?: string;
  sortable?: boolean;
  render: (row: T) => React.ReactNode;
}

export type SortValue = string | null;

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  skeletonRows?: number;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  sort?: SortValue;
  onSortChange?: (next: SortValue) => void;
  selectedKey?: string | null;
  className?: string;
  /** Accessible caption, hidden visually but available to screen readers. */
  caption: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  skeletonRows = 6,
  empty,
  onRowClick,
  sort,
  onSortChange,
  selectedKey,
  className,
  caption,
}: DataTableProps<T>) {
  const toggleSort = (key: string) => {
    if (!onSortChange) return;
    onSortChange(sort === key ? `-${key}` : sort === `-${key}` ? null : key);
  };

  return (
    <div className={cn('cd-table-wrap', className)}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line bg-canvas/80">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                aria-sort={
                  !col.sortable || !sort
                    ? undefined
                    : sort === col.key
                      ? 'ascending'
                      : sort === `-${col.key}`
                        ? 'descending'
                        : 'none'
                }
                className={cn('px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted', col.className)}
              >
                {col.sortable && onSortChange ? (
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className="inline-flex items-center gap-1.5 rounded transition-colors hover:text-brand-700"
                  >
                    {col.header}
                    <ArrowUpDown
                      className={cn('size-3', (sort === col.key || sort === `-${col.key}`) ? 'text-brand-600' : 'text-line-strong')}
                      aria-hidden
                    />
                    <span className="sr-only">, sort by {col.key}</span>
                  </button>
                ) : (
                  col.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="p-0">
                <TableSkeleton rows={skeletonRows} cols={columns.length} />
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-0">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const key = rowKey(row);
              const interactive = Boolean(onRowClick);
              return (
                <tr
                  key={key}
                  data-row-key={key}
                  onClick={interactive ? () => onRowClick?.(row) : undefined}
                  onKeyDown={
                    interactive
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick?.(row);
                          }
                        }
                      : undefined
                  }
                  tabIndex={interactive ? 0 : undefined}
                  aria-selected={selectedKey === key || undefined}
                  className={cn(
                    'bg-surface transition-colors',
                    interactive && 'cursor-pointer hover:bg-brand-50/50 focus-visible:bg-brand-50/60',
                    selectedKey === key && 'bg-brand-50/70 hover:bg-brand-50/70',
                  )}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-4 py-3 align-middle text-ink-soft', col.className)}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, pageSize, total, onChange, className }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className={cn('flex items-center justify-between gap-4 px-1 py-3', className)}>
      <p className="text-xs text-muted tabular-nums">
        Showing <span className="font-semibold text-ink-soft">{from}</span>–
        <span className="font-semibold text-ink-soft">{to}</span> of{' '}
        <span className="font-semibold text-ink-soft">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <IconButton label="Previous page" size="iconSm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft />
        </IconButton>
        <span className="px-1 text-xs font-medium text-muted tabular-nums">
          {page} / {totalPages}
        </span>
        <IconButton label="Next page" size="iconSm" variant="outline" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          <ChevronRight />
        </IconButton>
      </div>
    </div>
  );
}
