import Link from 'next/link';
import { ArrowRight, ShieldCheck, Server, BadgeCheck } from 'lucide-react';
import { buttonVariants } from '@/components/ui';

const TRUST_POINTS = [
  { icon: ShieldCheck, label: 'GDPR DPA with every plan' },
  { icon: Server, label: 'Google Cloud hosting · EU instance on request' },
  { icon: BadgeCheck, label: 'No per-agent pricing, ever' },
];

/**
 * Home hero: serif display headline, concrete value proposition, dual CTA and
 * a trust strip. The light grid + glow background comes from the theme
 * (bg-grid-light / bg-hero-glow) — no images.
 */
export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-canvas" aria-labelledby="hero-heading">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-grid-light bg-grid [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" aria-hidden />

      <div className="cd-container relative py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="cd-kicker animate-fade-up">Student services desk for higher education</p>

          <h1
            id="hero-heading"
            className="cd-display mt-6 animate-fade-up [animation-delay:60ms]"
          >
            Every student query, resolved on time — and the reporting to prove it.
          </h1>

          <p className="cd-lead mx-auto mt-6 max-w-2xl animate-fade-up [animation-delay:120ms]">
            CampusDesk replaces the registry’s shared mailbox with a real service desk: students raise
            tickets about syllabus, exams, results, fees, accommodation and IT; your staff resolve them
            against per-category SLAs; and every term ends with numbers, not anecdotes.
          </p>

          <div className="mt-8 flex animate-fade-up flex-col items-center justify-center gap-3 [animation-delay:180ms] sm:flex-row">
            <Link href="/signup" className={buttonVariants({ size: 'lg', className: 'w-full sm:w-auto' })}>
              Start free — live in a week
              <ArrowRight aria-hidden />
            </Link>
            <Link href="/contact" className={buttonVariants({ variant: 'outline', size: 'lg', className: 'w-full sm:w-auto' })}>
              Book a walkthrough
            </Link>
          </div>

          <ul className="mt-8 flex animate-fade-up flex-col items-center justify-center gap-x-6 gap-y-2 [animation-delay:240ms] sm:flex-row">
            {TRUST_POINTS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Icon className="size-3.5 text-brand-500" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>

        {children && <div className="mt-14 animate-fade-up [animation-delay:300ms]">{children}</div>}
      </div>
    </section>
  );
}
