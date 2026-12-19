import { Timer, Quote } from 'lucide-react';
import { Badge } from '@/components/ui';
import { CATEGORIES } from '@/content/site';

/**
 * The ten service categories, with a realistic student quote and the default
 * SLA target for each. Categories are fully editable per institution — this is
 * the shipped default set.
 */
export function CategoryShowcase() {
  return (
    <section aria-labelledby="categories-heading" className="cd-container py-16 lg:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="cd-kicker">Ten desks, one queue</p>
        <h2 id="categories-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
          Built around the queries your students actually send
        </h2>
        <p className="cd-lead mt-4">
          Each category routes to the right department, carries its own SLA target and accumulates
          its own knowledge base. Rename them, retire them, add your own — the defaults below are
          what institutions run on day one.
        </p>
      </div>

      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CATEGORIES.map((c) => {
          const Icon = c.icon;
          return (
            <li key={c.id} className="cd-card flex flex-col p-5 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <Badge tone="neutral" size="sm" className="gap-1">
                  <Timer className="size-3" aria-hidden />
                  {c.defaultSlaHours}h SLA
                </Badge>
              </div>
              <h3 className="mt-4 text-sm font-semibold leading-snug text-ink">{c.name}</h3>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{c.blurb}</p>
              <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-3 text-2xs italic leading-relaxed text-muted-soft">
                <Quote className="mt-px size-3 shrink-0" aria-hidden />
                {c.example}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
