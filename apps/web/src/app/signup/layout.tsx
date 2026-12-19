import type { Metadata } from 'next';
import { SessionProvider } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Create your institution',
  description:
    'Set up a CampusDesk service desk for your university or college in three steps — institution, administrator account, review.',
  robots: { index: true, follow: true },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
