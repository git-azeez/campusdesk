'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { buttonVariants } from '@/components/ui';
import { MAIN_NAV } from '@/content/site';
import { Logo } from './Logo';

/**
 * Sticky marketing header. Condenses (tighter padding + border/shadow) once
 * the page scrolls. Mobile menu is a disclosure with aria-expanded/controls,
 * Escape-to-close and focus-visible rings from the global theme.
 */
export function SiteHeader() {
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const panelId = 'site-mobile-nav';

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu on navigation and on Escape.
  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b bg-canvas/85 backdrop-blur-md transition-all duration-200',
        scrolled || open ? 'border-line shadow-sm' : 'border-transparent',
      )}
    >
      <div className="cd-container">
        <div
          className={cn(
            'flex items-center justify-between gap-4 transition-all duration-200',
            scrolled ? 'py-2.5' : 'py-4',
          )}
        >
          <Logo />

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {MAIN_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-control px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'text-brand-700'
                      : 'text-muted hover:bg-brand-50 hover:text-brand-700',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <Link href="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              Sign in
            </Link>
            <Link href="/signup" className={buttonVariants({ size: 'sm' })}>
              Start free
              <ArrowRight aria-hidden />
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-control text-ink-soft transition-colors hover:bg-brand-50 lg:hidden"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <div id={panelId} className="animate-fade-up border-t border-line bg-surface lg:hidden">
          <nav aria-label="Mobile" className="cd-container flex flex-col gap-1 py-4">
            {MAIN_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-control px-3 py-2.5 text-base font-medium transition-colors',
                    active ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-brand-50',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="cd-divider my-2" />
            <div className="flex flex-col gap-2 px-1">
              <Link href="/login" className={buttonVariants({ variant: 'outline', className: 'w-full' })}>
                Sign in
              </Link>
              <Link href="/signup" className={buttonVariants({ className: 'w-full' })}>
                Start free
                <ArrowRight aria-hidden />
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
