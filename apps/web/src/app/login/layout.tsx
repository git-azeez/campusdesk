import type { Metadata } from 'next';
import { SessionProvider } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your institution’s CampusDesk service desk.',
  robots: { index: false, follow: false },
};

/**
 * The session provider is mounted here (and on /signup and in the portal layout),
 * never in the core-owned root layout — public marketing pages should not pay for
 * a refresh round-trip.
 */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
