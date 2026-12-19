'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Menu, Plus, Search, X } from 'lucide-react';
import { Button, IconButton, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Notification } from '@/lib/api/types';
import { NotificationsMenu } from './NotificationsMenu';
import { UserMenu } from './UserMenu';

export interface TopBarProps {
  unreadCount: number;
  onReadNotification: (notification: Notification) => void;
  onOpenMobileNav: () => void;
  onShowShortcuts: () => void;
  /** Forwarded so `/` can focus the search field from anywhere in the shell. */
  searchRef: React.RefObject<HTMLInputElement>;
  canCreateTickets?: boolean;
}

export function TopBar({
  unreadCount,
  onReadNotification,
  onOpenMobileNav,
  onShowShortcuts,
  searchRef,
  canCreateTickets = true,
}: TopBarProps) {
  const router = useRouter();
  const [term, setTerm] = React.useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = term.trim();
    if (!query) {
      searchRef.current?.focus();
      return;
    }
    router.push(`/app/tickets?search=${encodeURIComponent(query)}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-surface/80 sm:gap-3 sm:px-5">
      <IconButton
        label="Open navigation"
        variant="outline"
        className="shrink-0 [@media(min-width:900px)]:hidden"
        onClick={onOpenMobileNav}
      >
        <Menu />
      </IconButton>

      <form role="search" onSubmit={submit} className="relative min-w-0 flex-1">
        <label htmlFor="global-search" className="sr-only">
          Search tickets
        </label>
        <Input
          id="global-search"
          ref={searchRef}
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search tickets by reference, title or student…"
          autoComplete="off"
          leading={<Search aria-hidden />}
          trailing={
            term ? (
              <button
                type="button"
                onClick={() => {
                  setTerm('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-pill p-0.5 text-muted-soft transition-colors hover:bg-canvas hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : (
              <kbd className="hidden rounded border border-line-strong bg-canvas px-1 font-mono text-2xs text-muted-soft sm:block">
                /
              </kbd>
            )
          }
          className={cn('h-9 text-sm')}
        />
      </form>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {canCreateTickets && (
          <Button variant="primary" size="sm" className="hidden sm:inline-flex" onClick={() => router.push('/app/tickets/new')}>
            <Plus aria-hidden />
            New ticket
          </Button>
        )}
        {canCreateTickets && (
          <IconButton
            label="Raise a new ticket"
            variant="primary"
            className="sm:hidden"
            onClick={() => router.push('/app/tickets/new')}
          >
            <Plus />
          </IconButton>
        )}

        <NotificationsMenu unreadCount={unreadCount} onReadOne={onReadNotification} />
        <UserMenu onShowShortcuts={onShowShortcuts} />
      </div>
    </header>
  );
}
