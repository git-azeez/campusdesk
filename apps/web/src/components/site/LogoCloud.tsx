import { LOGO_CLOUD, LOGO_CLOUD_NOTE } from '@/content/site';

/**
 * Trust band: representative early-adopter institutions, rendered as quiet
 * monogram tiles (no logo images, no fake brand assets).
 */
export function LogoCloud() {
  return (
    <section aria-labelledby="logo-cloud-heading" className="border-b border-line bg-surface">
      <div className="cd-container py-10 lg:py-12">
        <h2 id="logo-cloud-heading" className="text-center text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          Chosen by registries and student-services teams across the EU
        </h2>
        <ul className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {LOGO_CLOUD.map((org) => (
            <li key={org.name} className="flex flex-col items-center gap-2 rounded-card border border-line bg-canvas/60 px-3 py-4 text-center">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-pill bg-brand-100 font-display text-sm font-semibold text-brand-800 ring-1 ring-inset ring-brand-200"
              >
                {org.initials}
              </span>
              <span className="text-xs font-semibold leading-snug text-ink-soft">{org.name}</span>
              <span className="text-2xs leading-snug text-muted">{org.type}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-center text-2xs text-muted-soft">{LOGO_CLOUD_NOTE}</p>
      </div>
    </section>
  );
}
