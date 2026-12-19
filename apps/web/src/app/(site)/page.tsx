import type { Metadata } from 'next';
import Link from 'next/link';
import { Timer, Bell, BarChart3, TrendingUp, ArrowRight } from 'lucide-react';
import { Hero } from '@/components/site/Hero';
import { LogoCloud } from '@/components/site/LogoCloud';
import { FeatureGrid } from '@/components/site/FeatureGrid';
import { HowItWorks } from '@/components/site/HowItWorks';
import { CategoryShowcase } from '@/components/site/CategoryShowcase';
import { ProductMock } from '@/components/site/ProductMock';
import { StatsBand, type PublicStats } from '@/components/site/StatsBand';
import { Testimonials } from '@/components/site/Testimonials';
import { PricingTable } from '@/components/site/PricingTable';
import { Faq } from '@/components/site/Faq';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, organizationLd, softwareApplicationLd, faqPageLd } from '@/components/site/seo';
import { HOME_FAQ } from '@/content/faq';
import { cn } from '@/lib/cn';

export const metadata: Metadata = buildMetadata({
  title: 'The student services desk for universities and colleges',
  description:
    'CampusDesk turns the registry’s shared mailbox into a managed service desk: tickets for syllabus, exams, results, fees, admissions, accommodation, library and IT — with per-category SLAs, announcements, a knowledge base and committee-ready reporting. Hosted on Google Cloud, GDPR-ready.',
  path: '/',
});

/** Server-side fetch of aggregated platform stats. Degrades to null on any
 *  failure — StatsBand then renders honest static product facts. */
async function getPublicStats(): Promise<PublicStats | null> {
  const base = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL;
  if (!base) return null;
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/public/stats`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<PublicStats>;
    if (
      typeof data.institutions !== 'number' ||
      typeof data.ticketsResolved !== 'number' ||
      typeof data.avgResolutionHours !== 'number' ||
      typeof data.satisfaction !== 'number'
    ) {
      return null;
    }
    return data as PublicStats;
  } catch {
    return null;
  }
}

const SLA_POINTS = [
  {
    icon: Timer,
    title: 'The clock is part of the ticket',
    body: 'Every category ships with a response target — 8h for IT faults, 12h for accommodation, 24h for exam clashes, 72h for results queries. dueAt is set server-side the moment a student submits, so nobody can quietly lose a deadline.',
  },
  {
    icon: Bell,
    title: 'Breaches are prevented, not counted',
    body: 'Staff get SLA warnings before a ticket goes amber and again before it goes red. Waiting on the student pauses the clock transparently — the same rules the student can see, applied the same way to every desk.',
  },
  {
    icon: BarChart3,
    title: 'Reporting that survives scrutiny',
    body: 'Volume by category, first-reply and resolution times, breach rate, satisfaction and a created-vs-resolved trend. Take the term report to the senate committee instead of a defence of the shared mailbox.',
  },
];

const TREND = [
  { label: 'Results & Grades', created: 92, resolved: 88, pct: 96 },
  { label: 'Examinations', created: 64, resolved: 63, pct: 94 },
  { label: 'Fees & Payments', created: 41, resolved: 40, pct: 91 },
  { label: 'Hostel', created: 38, resolved: 37, pct: 97 },
  { label: 'IT & Network', created: 57, resolved: 55, pct: 89 },
];

function SlaSection() {
  return (
    <section aria-labelledby="sla-heading" className="cd-container py-16 lg:py-24">
      <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="cd-kicker">SLAs & reporting</p>
          <h2 id="sla-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
            Deadlines you can see, numbers you can defend
          </h2>
          <p className="cd-lead mt-4">
            A service desk without SLA discipline is just a slower email. CampusDesk makes the clock,
            the breach and the trend visible to the same people who have to act on them.
          </p>
          <ul className="mt-8 space-y-6">
            {SLA_POINTS.map((p) => {
              const Icon = p.icon;
              return (
                <li key={p.title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-ink">{p.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{p.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Term report mock — built in CSS from the design tokens */}
        <div className="cd-card overflow-hidden shadow-lg" role="img" aria-label="Mock term report: SLA attainment and created-versus-resolved tickets by category">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Term report — November</h3>
              <p className="mt-0.5 text-xs text-muted">Aldenburg University · all departments</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-accent/25 bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-accent-700">
              <TrendingUp className="size-3" aria-hidden />
              94% within SLA
            </span>
          </div>
          <div className="space-y-4 px-5 py-5">
            {TREND.map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-soft">{row.label}</span>
                  <span className="tabular-nums text-muted">
                    {row.created} created · {row.resolved} resolved
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-pill bg-canvas ring-1 ring-inset ring-line">
                  <div
                    className={cn(
                      'h-full rounded-pill',
                      row.pct >= 94 ? 'bg-accent-500' : row.pct >= 90 ? 'bg-warn' : 'bg-danger',
                    )}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-canvas/60 text-center">
            {[
              { v: '17.4h', l: 'Avg first reply' },
              { v: '31.2h', l: 'Avg resolution' },
              { v: '4.6 / 5', l: 'Satisfaction' },
            ].map((s) => (
              <div key={s.l} className="px-2 py-4">
                <p className="font-display text-xl font-semibold tabular-nums text-brand-950">{s.v}</p>
                <p className="mt-0.5 text-2xs text-muted">{s.l}</p>
              </div>
            ))}
          </div>
          <p className="border-t border-line px-5 py-3 text-2xs text-muted-soft">
            Illustrative report from a seeded demo institution — your numbers start accumulating on day one.
          </p>
        </div>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const stats = await getPublicStats();

  return (
    <>
      <JsonLd data={[organizationLd(), softwareApplicationLd(), faqPageLd(HOME_FAQ)]} />

      <Hero>
        <ProductMock />
      </Hero>

      <LogoCloud />
      <FeatureGrid />
      <HowItWorks />
      <CategoryShowcase />
      <SlaSection />
      <StatsBand stats={stats} />
      <Testimonials />

      <section aria-labelledby="home-pricing-heading" className="cd-container py-16 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="cd-kicker">Pricing</p>
          <h2 id="home-pricing-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
            Per institution, never per agent
          </h2>
          <p className="cd-lead mt-4">
            Tiered by enrolled students. Unlimited tickets, unlimited staff accounts, every category
            and the DPA included in all plans.
          </p>
        </div>
        <div className="mt-12">
          <PricingTable compact />
        </div>
        <p className="mt-8 text-center">
          <Link href="/pricing" className="cd-link inline-flex items-center gap-1.5 text-sm">
            Full comparison, self-hosted licence and VAT details
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </p>
      </section>

      <section aria-label="Frequently asked questions" className="border-t border-line bg-surface py-16 lg:py-24">
        <div className="cd-container">
          <Faq items={HOME_FAQ} title="Questions committees actually ask" intro="If yours is not here, write to us — a human answers within one business day." />
        </div>
      </section>

      <CtaBand />
    </>
  );
}
