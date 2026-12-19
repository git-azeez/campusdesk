import { Building2, CheckCircle2, Timer, Star, Layers, Users, Globe, Clock } from 'lucide-react';

export interface PublicStats {
  institutions: number;
  ticketsResolved: number;
  avgResolutionHours: number;
  satisfaction: number;
}

const FALLBACK = [
  {
    icon: Layers,
    value: '10',
    label: 'Service categories',
    hint: 'Syllabus to grievances, each with its own SLA and department routing.',
  },
  {
    icon: Users,
    value: '4',
    label: 'Scoped roles',
    hint: 'Student, staff, admin and platform — enforced server-side per tenant.',
  },
  {
    icon: Globe,
    value: 'GCP',
    label: 'Data residency',
    hint: 'Google Cloud us-west1 standard; dedicated EU instance or self-hosting on request. Transfers under SCCs.',
  },
  {
    icon: Clock,
    value: '24/7',
    label: 'Student self-service',
    hint: 'Announcements and knowledge base deflect the repeated questions.',
  },
];

/**
 * Metrics band. When the platform stats API is reachable we show real,
 * aggregated numbers; otherwise we fall back to honest product facts rather
 * than invented metrics. `stats` is resolved server-side by the page.
 */
export function StatsBand({ stats }: { stats: PublicStats | null }) {
  const tiles = stats
    ? [
        {
          icon: Building2,
          value: new Intl.NumberFormat('en-GB').format(stats.institutions),
          label: 'Institutions on the platform',
          hint: 'Universities, colleges and schools running their desk on CampusDesk.',
        },
        {
          icon: CheckCircle2,
          value: new Intl.NumberFormat('en-GB', { notation: 'compact' }).format(stats.ticketsResolved),
          label: 'Student tickets resolved',
          hint: 'Across every category — exams, results, fees, accommodation, IT and more.',
        },
        {
          icon: Timer,
          value: `${Math.round(stats.avgResolutionHours)}h`,
          label: 'Average resolution time',
          hint: 'From ticket creation to resolution, measured per institution SLA.',
        },
        {
          icon: Star,
          value: `${stats.satisfaction.toFixed(1)} / 5`,
          label: 'Student satisfaction',
          hint: 'Ratings students leave after their ticket is resolved.',
        },
      ]
    : FALLBACK;

  return (
    <section aria-labelledby="stats-heading" className="relative overflow-hidden bg-navy-gradient text-white">
      <div
        className="pointer-events-none absolute inset-0 bg-grid-light bg-grid opacity-[0.07]"
        aria-hidden
      />
      <div className="cd-container relative py-14 lg:py-20">
        <h2 id="stats-heading" className="text-center font-display text-2xl font-semibold text-white sm:text-3xl">
          {stats ? 'The platform, in numbers' : 'What every institution gets'}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-brand-100">
          {stats
            ? 'Live, aggregated across all CampusDesk tenants. Non-identifying — no institution or student data leaves its tenancy.'
            : 'Fixed capabilities that do not depend on anyone’s marketing department: the defaults your desk runs on from day one.'}
        </p>
        <dl className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((t) => {
            const Icon = t.icon;
            return (
              <div
                key={t.label}
                className="rounded-card border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm"
              >
                <Icon className="size-5 text-accent-300" aria-hidden />
                <dd className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">{t.value}</dd>
                <dt className="mt-1 text-sm font-semibold text-brand-100">{t.label}</dt>
                <p className="mt-1.5 text-xs leading-relaxed text-brand-200/90">{t.hint}</p>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
