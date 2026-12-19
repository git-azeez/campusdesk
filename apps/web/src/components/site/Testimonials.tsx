import { Quote } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { TESTIMONIALS } from '@/content/site';

/** Quotes from named (fictional, representative) higher-ed professionals. */
export function Testimonials() {
  return (
    <section aria-labelledby="testimonials-heading" className="border-y border-line bg-surface">
      <div className="cd-container py-16 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="cd-kicker">From the people who run the desk</p>
          <h2 id="testimonials-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
            Registrars, exams officers and accounts teams
          </h2>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => {
            const [first, ...rest] = t.name.replace(/^Dr\.\s*/, '').split(' ');
            return (
              <figure key={t.name} className="cd-card flex flex-col p-6">
                <Quote className="size-6 text-brand-200" aria-hidden />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-ink-soft">
                  “{t.quote}”
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-5">
                  <Avatar firstName={first} lastName={rest.join(' ')} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{t.name}</p>
                    <p className="truncate text-xs text-muted">
                      {t.role}, {t.institution}
                    </p>
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
        <p className="mt-6 text-center text-2xs text-muted-soft">
          Names and institutions are representative composites of early design partners; quotes reflect their stated experience.
        </p>
      </div>
    </section>
  );
}
