import type { Metadata } from 'next';
import Link from 'next/link';
import { Landmark, School, GraduationCap, Network, ArrowRight, Check } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, organizationLd } from '@/components/site/seo';
import { buttonVariants } from '@/components/ui';
import { cn } from '@/lib/cn';

export const metadata: Metadata = buildMetadata({
  title: 'Solutions — universities, colleges, schools and multi-campus groups',
  description:
    'How CampusDesk fits each kind of institution: universities with a registry and separate desks, colleges consolidating student services, schools with a single office, and multi-campus groups needing one queue per campus with consolidated reporting.',
  path: '/solutions',
});

interface Segment {
  id: string;
  name: string;
  icon: typeof Landmark;
  who: string;
  pains: string[];
  fits: string[];
  plan: string;
}

const SEGMENTS: Segment[] = [
  {
    id: 'universities',
    name: 'Universities',
    icon: Landmark,
    who: '10,000–40,000 students · a registry, an exams office, finance, accommodation and IT that rarely share a tool',
    pains: [
      'Results week turns the registry inbox into triage: 900 emails, no ownership, no visibility of what is about to breach.',
      'Exam clashes are discovered by students, not by the exams office, and resolved by ad-hoc negotiation.',
      'Grievances arrive mixed in with routine queries — no restricted handling, no defensible audit trail.',
      'The senate asks for resolution times and satisfaction data, and the answer is a fortnight of manual collation.',
    ],
    fits: [
      'Department-level routing puts exams, finance, accommodation and IT on their own queues with their own SLAs.',
      'Restricted grievance category with named handlers and an immutable event log — procurement-ready for your legal team.',
      'Announcements to a single department let the exams office kill a duplicate-ticket spike in one publish.',
      'Term reports — breach rate, first reply, category trends, satisfaction — export-ready for committee.',
    ],
    plan: 'Institution plan, or Multi-campus Group above 15,000 students',
  },
  {
    id: 'colleges',
    name: 'Colleges',
    icon: School,
    who: '2,000–10,000 students · one student-services team wearing several hats',
    pains: [
      'A single shared mailbox handles fees, accommodation and academic queries — nothing is prioritised, everything is urgent.',
      'Duplicate fee payments and unposted transfers consume days at reconciliation because the complaint trail lives in email.',
      'Staff turnover means institutional knowledge leaves with the person who "knew how regrades worked".',
    ],
    fits: [
      'One queue with per-category SLAs replaces the mailbox; priorities are explicit, not implied by who shouts loudest.',
      'Fees & Payments tickets keep the full comment trail and attachments — finance reconciles against references, not memory.',
      'The knowledge base turns every repeated answer into an article linked to its category, so onboarding a new officer takes a day.',
      'Runs comfortably on the Essential tier — unlimited staff accounts means no licence maths when roles change.',
    ],
    plan: 'Essential or Institution plan',
  },
  {
    id: 'schools',
    name: 'Schools and sixth-form colleges',
    icon: GraduationCap,
    who: '500–2,500 students and families · a single office handling everything from uniform to exam access arrangements',
    pains: [
      'Queries arrive from students and parents by phone, email and corridor — only the email ones get tracked.',
      'Exam access arrangements and special-consideration requests are sensitive and cannot sit in a general inbox.',
      'Term-time spikes (results days, enrolment weeks) arrive predictably and are still handled reactively.',
    ],
    fits: [
      'A single tracked queue with references families can quote — the corridor conversation becomes a ticket at the front desk, raised by staff on the student\u2019s behalf.',
      'Sensitive categories with restricted visibility keep access arrangements away from general staff.',
      'Pinned, expiring announcements front-load results-day and enrolment instructions before the spike lands.',
      'Smallest footprint: one admin, a handful of staff accounts, live in an afternoon.',
    ],
    plan: 'Essential plan',
  },
  {
    id: 'multi-campus',
    name: 'Multi-campus groups',
    icon: Network,
    who: 'Several institutions or campuses under one group · 20,000+ students across sites, often in several countries',
    pains: [
      'Each campus runs a different tool (or none), so the group has no comparable service data at all.',
      'Central student services cannot see whether a campus is breaching SLAs until complaints escalate.',
      'Rolling out one standard per campus usually means an integration project per campus.',
    ],
    fits: [
      'One tenant per campus with hard isolation, administered under a single group — same categories, same SLA templates, same reporting definitions.',
      'Consolidated cross-campus reporting: compare breach rates and resolution times between sites without merging data.',
      'Per-campus branding and support addresses, so each site still looks like itself to its own students.',
      'Rollout is per-campus and reversible — pilot at the smallest site, then template the configuration outward.',
    ],
    plan: 'Multi-campus Group plan',
  },
];

export default function SolutionsPage() {
  return (
    <>
      <JsonLd data={organizationLd()} />

      <PageHeader
        kicker="Solutions"
        title="One desk, shaped to your institution"
        lead="The software is the same everywhere — what changes is how you route, restrict and report. Find the section that sounds like your term."
        actions={
          <nav aria-label="Jump to a segment" className="flex flex-wrap justify-center gap-2">
            {SEGMENTS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-soft shadow-sm transition-colors hover:border-brand-300 hover:text-brand-700"
              >
                <s.icon className="size-3.5 text-brand-500" aria-hidden />
                {s.name}
              </a>
            ))}
          </nav>
        }
      />

      <div className="cd-container py-14 lg:py-20">
        <div className="space-y-16 lg:space-y-20">
          {SEGMENTS.map((seg) => (
            <section key={seg.id} id={seg.id} aria-labelledby={`${seg.id}-heading`} className="scroll-mt-28">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-card bg-brand-950 text-white shadow-md">
                  <seg.icon className="size-6" aria-hidden />
                </span>
                <div>
                  <h2 id={`${seg.id}-heading`} className="font-display text-2xl font-semibold text-brand-950 sm:text-3xl">
                    {seg.name}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted">{seg.who}</p>
                </div>
              </div>

              <div className="mt-8 grid gap-5 lg:grid-cols-2">
                <div className={cn('cd-card p-6')}>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-danger">
                    What we keep hearing
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {seg.pains.map((p) => (
                      <li key={p} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-pill bg-danger/60" aria-hidden />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={cn('cd-card border-accent/25 p-6')}>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-accent-700">
                    How CampusDesk answers it
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {seg.fits.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
                        <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <span>
                  Typical setup: <span className="font-medium text-ink-soft">{seg.plan}</span>
                </span>
                <Link href="/pricing" className="cd-link inline-flex items-center gap-1">
                  Compare plans
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </p>
            </section>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-center gap-3 rounded-card border border-line bg-surface p-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="font-display text-xl font-semibold text-brand-950">
              Not sure which shape you are?
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              Send us your student headcount, office structure and worst recurring query. We will tell
              you honestly whether CampusDesk fits — including when a well-run mailbox would serve you better.
            </p>
          </div>
          <Link href="/contact" className={buttonVariants({ className: 'shrink-0' })}>
            Talk to us
            <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>

      <CtaBand
        title="Pilot one campus, one department, one term."
        body="That is how every group rollout we have seen actually started. The pilot generates the SLA and satisfaction evidence that makes the group-wide decision a formality."
      />
    </>
  );
}
