import Link from 'next/link';
import { Compass, ArrowRight, LifeBuoy } from 'lucide-react';
import { buttonVariants } from '@/components/ui';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { LogoMark } from '@/components/site/Logo';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

const LINKS = [
  { href: '/', label: 'Home — what CampusDesk is' },
  { href: '/features', label: 'Features — the full capability list' },
  { href: '/pricing', label: 'Pricing — tiers in EUR' },
  { href: '/security', label: 'Security — the control set' },
  { href: '/status', label: 'Status — is the platform up?' },
  { href: '/contact', label: 'Contact — ask a human' },
];

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="cd-container flex flex-col items-center py-20 text-center lg:py-28">
          <span className="flex size-16 items-center justify-center rounded-card bg-brand-50 ring-1 ring-inset ring-brand-100">
            <LogoMark className="size-10" />
          </span>
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.2em] text-muted">Error 404</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-brand-950 sm:text-5xl">
            This ticket does not exist.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
            The page you asked for could not be found — it may have moved, or the link was mistyped.
            Unlike a lost email in a shared mailbox, nothing here is silently dropped: everything
            useful is one click away.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/" className={buttonVariants({ size: 'lg' })}>
              Back to home
              <ArrowRight aria-hidden />
            </Link>
            <Link href="/contact" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              <LifeBuoy aria-hidden />
              Report a broken link
            </Link>
          </div>
          <nav aria-label="Useful pages" className="mt-12 w-full max-w-md text-left">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              <Compass className="size-3.5 text-brand-500" aria-hidden />
              Where you probably wanted to go
            </h2>
            <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface shadow-sm">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-700"
                  >
                    {l.label}
                    <ArrowRight className="size-4 shrink-0 text-brand-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
