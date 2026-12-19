'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Keyboard, LogOut, Settings, UserRound } from 'lucide-react';
import { Avatar, Badge, Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ROLE_LABEL, fullName } from '@/lib/format';
import { useSession } from '@/lib/auth/session';
import { isManagerRole } from '@/lib/portal/nav';
import { Popover } from './Popover';

export function UserMenu({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const { user, logout } = useSession();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const signOut = async () => {
    setSigningOut(true);
    await logout();
    router.replace('/login');
  };

  if (!user) return null;

  return (
    <Popover
      label="Account menu"
      panelClassName="w-[min(18rem,calc(100vw-2rem))]"
      trigger={
        <>
          <Avatar firstName={user.firstName} lastName={user.lastName} src={user.avatarUrl} size="sm" />
          <span className="hidden min-w-0 text-left leading-tight sm:block">
            <span className="block max-w-[9rem] truncate text-sm font-medium text-ink">{fullName(user)}</span>
            <span className="block text-2xs text-muted">{ROLE_LABEL[user.role]}</span>
          </span>
          <ChevronDown className="size-3.5 text-muted-soft" aria-hidden />
        </>
      }
    >
      {({ close }) => (
        <div>
          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center gap-3">
              <Avatar firstName={user.firstName} lastName={user.lastName} src={user.avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{fullName(user)}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge tone="brand" size="sm">
                {ROLE_LABEL[user.role]}
              </Badge>
              {user.externalRef && (
                <Badge tone="neutral" size="sm">
                  {user.externalRef}
                </Badge>
              )}
              {user.institution?.name && (
                <span className="truncate text-2xs text-muted-soft">{user.institution.name}</span>
              )}
            </div>
          </div>

          <ul className="p-1.5">
            <MenuItem href="/app/profile" icon={<UserRound aria-hidden />} onClick={close}>
              My profile
            </MenuItem>
            {isManagerRole(user.role) && (
              <MenuItem href="/app/settings" icon={<Settings aria-hidden />} onClick={close}>
                Institution settings
              </MenuItem>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  close();
                  onShowShortcuts();
                }}
                className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink-soft"
              >
                <Keyboard className="size-4 text-muted-soft" aria-hidden />
                Keyboard shortcuts
                <kbd className="ml-auto rounded border border-line-strong bg-canvas px-1 font-mono text-2xs text-muted">?</kbd>
              </button>
            </li>
          </ul>

          <div className="border-t border-line p-1.5">
            <Button
              variant="ghost"
              size="sm"
              className={cn('w-full justify-start text-danger hover:bg-danger-soft hover:text-danger')}
              onClick={signOut}
              disabled={signingOut}
            >
              {signingOut ? <Spinner /> : <LogOut aria-hidden />}
              Sign out
            </Button>
          </div>
        </div>
      )}
    </Popover>
  );
}

function MenuItem({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink-soft"
      >
        <span className="text-muted-soft [&_svg]:size-4">{icon}</span>
        {children}
      </Link>
    </li>
  );
}
