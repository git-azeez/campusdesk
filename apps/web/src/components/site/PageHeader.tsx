import { cn } from '@/lib/cn';

/**
 * Standard interior-page header: kicker, serif h1, lead paragraph, optional
 * action slot. Keeps every subpage visually consistent.
 */
export function PageHeader({
  kicker,
  title,
  lead,
  actions,
  children,
  className,
}: {
  kicker: string;
  title: string;
  lead?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn('relative overflow-hidden border-b border-line bg-canvas', className)}
      aria-labelledby="page-heading"
    >
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden />
      <div className="cd-container relative py-14 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="cd-kicker">{kicker}</p>
          <h1 id="page-heading" className="cd-display mt-5 !text-4xl sm:!text-5xl">
            {title}
          </h1>
          {lead && <p className="cd-lead mx-auto mt-5 max-w-2xl">{lead}</p>}
          {actions && <div className="mt-7 flex flex-wrap items-center justify-center gap-3">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
