import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * CampusDesk brand mark: a navy "desk" tile with a teal resolution check.
 * Pure SVG — no image weight. Decorative, so aria-hidden; the wordmark carries
 * the accessible name.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden focusable="false">
      <rect x="1" y="1" width="30" height="30" rx="8" fill="var(--cd-brand-800)" />
      <rect x="5.5" y="8" width="21" height="13" rx="3" fill="none" stroke="#B0C9EE" strokeWidth="1.8" />
      <path d="M5.5 12.5h21" stroke="#B0C9EE" strokeWidth="1.4" opacity=".55" />
      <circle cx="8.8" cy="10.2" r="1" fill="#B0C9EE" />
      <circle cx="12" cy="10.2" r="1" fill="#B0C9EE" opacity=".6" />
      <path
        d="M11.6 16.6l2.9 2.9 6-6"
        fill="none"
        stroke="var(--cd-accent-500)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11 24.5h10" stroke="#7FA6E0" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({
  href = '/',
  tone = 'dark',
  className,
}: {
  href?: string;
  tone?: 'dark' | 'light';
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn('inline-flex items-center gap-2.5', className)}
      aria-label="CampusDesk — home"
    >
      <LogoMark />
      <span
        className={cn(
          'font-display text-lg font-semibold tracking-tight',
          tone === 'light' ? 'text-white' : 'text-brand-950',
        )}
      >
        Campus<span className={tone === 'light' ? 'text-accent-300' : 'text-brand-600'}>Desk</span>
      </span>
    </Link>
  );
}
