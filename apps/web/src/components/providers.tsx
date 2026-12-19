'use client';

/**
 * Core-owned provider tree. Both the marketing site and the portal render
 * inside this, so anything added here must be safe on public pages.
 */
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            retry: (failureCount, error) => {
              // Never retry a 4xx — the answer will not change.
              const status = (error as { status?: number })?.status;
              if (status && status >= 400 && status < 500) return false;
              return failureCount < 2;
            },
            refetchOnWindowFocus: false,
          },
          mutations: { retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        position="bottom-right"
        gap={10}
        offset={20}
        closeButton
        toastOptions={{
          duration: 5000,
          style: {
            borderRadius: '10px',
            border: '1px solid var(--cd-line)',
            background: 'var(--cd-surface)',
            color: 'var(--cd-ink)',
            boxShadow: 'var(--cd-shadow-lg)',
            fontSize: '14px',
          },
          classNames: {
            title: '!font-semibold !text-ink',
            description: '!text-muted',
            actionButton: '!bg-brand-600 !text-white !rounded-control !px-2.5 !py-1 !text-xs !font-semibold',
          },
        }}
      />
    </QueryClientProvider>
  );
}
