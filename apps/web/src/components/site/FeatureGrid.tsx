import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { FEATURES } from '@/content/site';

/** Nine-card capability grid used on the home page. */
export function FeatureGrid() {
  return (
    <section aria-labelledby="features-heading" className="cd-container py-16 lg:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="cd-kicker">The product</p>
        <h2 id="features-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
          A service desk built for how institutions actually work
        </h2>
        <p className="cd-lead mt-4">
          Not a generic helpdesk with an education skin. Categories, SLAs, roles and reporting model
          the registry, the exams office, finance and accommodation — from day one.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <article
              key={f.id}
              className="cd-card group p-6 transition-shadow hover:shadow-md"
            >
              <span className="flex size-10 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 transition-transform group-hover:scale-105">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-base font-semibold leading-snug text-ink">{f.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.blurb}</p>
            </article>
          );
        })}
      </div>

      <p className="mt-10 text-center">
        <Link href="/features" className="cd-link inline-flex items-center gap-1.5 text-sm">
          See the full capability breakdown
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </p>
    </section>
  );
}
