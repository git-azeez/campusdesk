'use client';

/**
 * Page-level role gate for the administration screens.
 *
 * `PortalShell` already refuses routes a role cannot see (via `canAccess`),
 * but each admin page guards itself as well so the rule lives next to the code
 * it protects — and so a page rendered outside the shell (tests, storybooks)
 * still refuses politely instead of firing ADMIN-only queries.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { LoadingBlock } from '@/components/portal/State';
import { ROLE_LABEL } from '@/lib/format';
import { useSession } from '@/lib/auth/session';
import type { Role } from '@/lib/api/types';

export function RoleGate({
  allow,
  guidance,
  children,
}: {
  /** Predicate over the signed-in user's role — pass `isManagerRole` etc. */
  allow: (role: Role | undefined) => boolean;
  /** One sentence telling the refused reader where their answer lives. */
  guidance?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, initialised } = useSession();

  if (!initialised || !user) {
    return <LoadingBlock rows={3} label="Checking your access" />;
  }

  if (!allow(user.role)) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="You do not have access to this page"
        message={
          <>
            Your role ({ROLE_LABEL[user.role]}) cannot open this area.{' '}
            {guidance ?? 'Ask an administrator at your institution if you believe this is wrong.'}
          </>
        }
        action={
          <Button variant="outline" size="sm" onClick={() => router.push('/app')}>
            Back to dashboard
          </Button>
        }
      />
    );
  }

  return <>{children}</>;
}
