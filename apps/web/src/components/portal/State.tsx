'use client';

/**
 * Shared loading / error / empty surfaces so every list behaves identically and
 * never causes layout jump.
 */
import * as React from 'react';
import { WifiOff } from 'lucide-react';
import { Alert, Button, ErrorState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ApiError } from '@/lib/api/errors';

export function describeError(error: unknown): { title: string; message: string } {
  if (error instanceof ApiError) {
    if (error.status === 0) {
      return {
        title: 'Cannot reach the service desk',
        message: 'The CampusDesk API is not responding. It may be starting up, or your connection dropped.',
      };
    }
    if (error.status === 403) return { title: 'You do not have access to this', message: error.message };
    if (error.status === 404) return { title: 'Not found', message: error.message };
    return { title: error.headline, message: error.message };
  }
  return {
    title: 'Something went wrong',
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
  };
}

export function LoadingBlock({
  rows = 4,
  className,
  label = 'Loading',
}: {
  rows?: number;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn('space-y-3', className)} role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className={cn('h-14 w-full', index === 0 && 'h-20')} />
      ))}
    </div>
  );
}

export function ErrorBlock({
  error,
  onRetry,
  className,
  compact,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}) {
  const { title, message } = describeError(error);

  if (compact) {
    return (
      <Alert
        tone="danger"
        title={title}
        className={className}
        action={
          onRetry ? (
            <Button variant="outline" size="xs" onClick={onRetry}>
              Retry
            </Button>
          ) : undefined
        }
      >
        <span className="flex items-start gap-2">
          <WifiOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {message}
        </span>
      </Alert>
    );
  }

  return <ErrorState title={title} message={message} onRetry={onRetry} className={className} />;
}
