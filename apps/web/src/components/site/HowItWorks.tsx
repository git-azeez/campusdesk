import { HOW_IT_WORKS } from '@/content/site';

/** Three-step narrative: student raises → staff resolves → institution improves. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="border-y border-line bg-surface">
      <div className="cd-container py-16 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="cd-kicker">How it works</p>
          <h2 id="how-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
            From shared mailbox to managed queue in three steps
          </h2>
        </div>

        <ol className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-6">
          {HOW_IT_WORKS.map((s) => {
            const Icon = s.icon;
            return (
              <li key={s.step} className="relative flex flex-col items-start">
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden
                    className="flex size-12 items-center justify-center rounded-card bg-brand-950 font-display text-lg font-semibold text-white shadow-md"
                  >
                    {s.step}
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <Icon className="size-5" aria-hidden />
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
