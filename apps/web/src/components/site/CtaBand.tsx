import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui';

/** Closing conversion band — navy gradient, two CTAs, no fluff. */
export function CtaBand({
  title = 'Give your registry its queue back.',
  body = 'Create your institution in minutes, import your students and staff, and run your first term on CampusDesk. No card, no sales call — the numbers you report to committee start accumulating on day one.',
  primaryLabel = 'Start free',
  primaryHref = '/signup',
  secondaryLabel = 'Talk to us',
  secondaryHref = '/contact',
}: {
  title?: string;
  body?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}) {
  return (
    <section aria-labelledby="cta-heading" className="relative overflow-hidden bg-navy-gradient">
      <div className="pointer-events-none absolute inset-0 bg-grid-light bg-grid opacity-[0.07]" aria-hidden />
      <div className="cd-container relative py-16 text-center lg:py-24">
        <h2 id="cta-heading" className="mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
          {title}
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-brand-100">{body}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={primaryHref}
            className={buttonVariants({ variant: 'accent', size: 'lg', className: 'w-full sm:w-auto' })}
          >
            {primaryLabel}
            <ArrowRight aria-hidden />
          </Link>
          <Link
            href={secondaryHref}
            className={buttonVariants({
              size: 'lg',
              className: 'w-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:w-auto',
            })}
          >
            {secondaryLabel}
          </Link>
        </div>
        <p className="mt-5 text-xs text-brand-200">
          Free to start · Hosted on Google Cloud · DPA signed with every plan
        </p>
      </div>
    </section>
  );
}
