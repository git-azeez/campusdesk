'use client';

/**
 * Local optimistic helpers for the settings panels.
 *
 * `useUpdateCategory` / `useUpdateDepartment` (lib/api/hooks.ts) invalidate on
 * success and toast on error, but they do not touch the cache optimistically —
 * and shared infrastructure is not ours to edit. These helpers patch the plain
 * array caches (`['categories']`, `['departments']`) at the call site and hand
 * back a rollback callback that is passed as the mutation's per-call `onError`,
 * so every toggle and inline save in Settings is instant and self-healing.
 */
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';

export interface OptimisticArray {
  /** Snapshot + patch one row of a plain `T[]` cache. Returns a rollback fn. */
  patchRow: <T extends { id: string }>(key: QueryKey, id: string, patch: Partial<T>) => () => void;
  /** Snapshot + remove one row. Returns a rollback fn. */
  removeRow: <T extends { id: string }>(key: QueryKey, id: string) => () => void;
}

export function useOptimisticArray(): OptimisticArray {
  const queryClient = useQueryClient();

  return React.useMemo(
    () => ({
      patchRow: <T extends { id: string }>(key: QueryKey, id: string, patch: Partial<T>) => {
        const previous = queryClient.getQueryData<T[]>(key);
        queryClient.setQueryData<T[]>(key, (old) =>
          old ? old.map((row) => (row.id === id ? { ...row, ...patch } : row)) : old,
        );
        return () => {
          if (previous !== undefined) queryClient.setQueryData<T[]>(key, previous);
        };
      },
      removeRow: <T extends { id: string }>(key: QueryKey, id: string) => {
        const previous = queryClient.getQueryData<T[]>(key);
        queryClient.setQueryData<T[]>(key, (old) => (old ? old.filter((row) => row.id !== id) : old));
        return () => {
          if (previous !== undefined) queryClient.setQueryData<T[]>(key, previous);
        };
      },
    }),
    [queryClient],
  );
}
