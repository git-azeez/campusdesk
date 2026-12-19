'use client';

/**
 * `/app` — the role-aware dashboard.
 *
 * The shell (`PortalShell`) has already gated auth and rendered the chrome, so
 * this page only picks the dashboard for the signed-in role. While the session
 * is bootstrapping we show the standard skeleton — never a white screen.
 */
import { useSession } from '@/lib/auth/session';
import { isDeskRole } from '@/lib/portal/nav';
import { LoadingBlock } from '@/components/portal/State';
import { DashboardDesk } from '@/components/portal/tickets/DashboardDesk';
import { DashboardStudent } from '@/components/portal/tickets/DashboardStudent';

export default function DashboardPage() {
  const { user } = useSession();

  if (!user) {
    return <LoadingBlock rows={5} label="Loading your dashboard" className="max-w-5xl" />;
  }

  return isDeskRole(user.role) ? <DashboardDesk user={user} /> : <DashboardStudent user={user} />;
}
