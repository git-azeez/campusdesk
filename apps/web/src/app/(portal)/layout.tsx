import type { Metadata } from 'next';
import { SessionProvider } from '@/lib/auth/session';
import { PortalShell } from '@/components/portal/PortalShell';

export const metadata: Metadata = {
  title: { default: 'Service desk', template: '%s · CampusDesk' },
  robots: { index: false, follow: false },
};

/**
 * The authenticated portal. `SessionProvider` lives here rather than in the
 * core-owned root layout, so public marketing pages never pay for a refresh
 * round-trip and never hold an access token.
 */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <PortalShell>{children}</PortalShell>
    </SessionProvider>
  );
}
