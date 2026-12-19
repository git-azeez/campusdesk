import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, softwareApplicationLd } from '@/components/site/seo';
import { FEATURES, CATEGORIES } from '@/content/site';
import { buttonVariants } from '@/components/ui';

export const metadata: Metadata = buildMetadata({
  title: 'Features — ticketing, SLAs, announcements, knowledge base and reporting',
  description:
    'A deep dive into every CampusDesk capability: the unified ticket queue, per-category SLA clocks, department routing, announcements, knowledge base, metrics, role-based access, notifications and multi-tenant isolation.',
  path: '/features',
});

/** Extra concrete detail per feature — the bullets under each section. */
const DETAIL: Record<string, string[]> = {
  queue: [
    'Filter by status, priority, category, department, assignee or free-text search across titles, descriptions and references.',
    'Sort by creation date or SLA due date — the queue defaults to "what breaches next".',
    'Human references (CD-2026-00421) that students can quote in an email or at the front desk.',
    'Soft deletes with a restore endpoint on everything — an accidentally deleted ticket is one click from coming back.',
  ],
  sla: [
    'Default targets per category: IT 8h, hostel 12h, exams and registration 24h, syllabus and fees 48h, results and admissions 72h — all editable.',
    'dueAt is computed server-side at creation; admins can extend it explicitly, and the extension is written to the audit trail.',
    'The clock pauses in PENDING_STUDENT and resumes when the student replies — the same rule students are told about.',
    'Breach counts feed the metrics endpoint, so SLA attainment is a report, not a spreadsheet exercise.',
  ],
  routing: [
    'Each category maps to a default department; tickets land in the right team\'s queue without student-side choices beyond the category.',
    'Staff claim a ticket in one click or admins assign explicitly; reassignment notifies both staff members and the student.',
    'Unassigned tickets are a first-class metric — nothing sits invisible in a department queue.',
    'Grievance tickets can be restricted to named handlers, with every view and transition logged.',
  ],
  announcements: [
    'Publish to all students or a single department; pin the important ones and set an expiry so stale notices retire themselves.',
    'Draft → publish → archive lifecycle means a comms officer can prepare results-week notices in advance.',
    'Announcements notify students in-app and are the single most effective ticket-deflection tool institutions use.',
    'Archived announcements remain searchable for staff — the institutional memory of "what we told students and when".',
  ],
  kb: [
    'Articles attach to categories, so "how regrades work" lives next to the Results & Grades queue.',
    'Slugs are unique per institution; drafts are invisible to students until published.',
    'View counts per article show which answers land and which questions keep arriving as tickets anyway.',
    'Staff write articles directly from a resolved ticket — the answer becomes the deflection.',
  ],
  metrics: [
    'Headline numbers: total, open, in progress, waiting on student, resolved, closed, SLA breached, unassigned.',
    'Averages that matter to a registrar: first-reply hours, resolution hours, satisfaction score.',
    'Breakdowns by category and priority, plus a daily created-vs-resolved trend for the term.',
    'Everything is scoped to your institution — metrics never leak across tenants, by construction.',
  ],
  roles: [
    'STUDENT: own tickets only — create, comment, view, rate. The scope is forced server-side, not by UI hiding.',
    'STAFF: the institution queue — claim, assign, set status and priority, add internal notes, publish announcements, manage the KB.',
    'ADMIN: everything staff can, plus users, categories, departments and institution settings.',
    'The tenant ID always comes from the verified session token — a forged request body cannot reach another institution.',
  ],
  notifications: [
    'In-app notifications for assignment, replies, status changes, SLA warnings and announcements, with an unread count in the shell.',
    'Students rate resolved tickets 1–5 with an optional comment; low ratings are visible to staff as a queue filter.',
    'Students can reopen a resolved ticket within 7 days; after that it closes and a new ticket starts a fresh trail.',
    'Every transition — including who triggered it — is written to an immutable event log shown on the ticket.',
  ],
  isolation: [
    'One database, hard tenant boundary: every row carries institutionId and every query is scoped to the caller\'s verified tenant.',
    'Institution branding (name, logo, primary colour, support email) is per-tenant and applied without a rebuild.',
    'Cross-institution access exists only for the platform owner role, and only for platform administration — never for ticket data.',
    'Self-hosted licence available for institutions that must keep data inside their own infrastructure.',
  ],
};

export default function FeaturesPage() {
  return (
    <>
      <JsonLd data={softwareApplicationLd()} />

      <PageHeader
        kicker="Features"
        title="Everything the desk does, in detail"
        lead="Nine capabilities that together replace the shared mailbox, the paper log and the end-of-term panic. Each section below maps to something your staff will use on day one."
      />

      {/* Anchor nav */}
      <nav
        aria-label="Feature sections"
        className="sticky top-[57px] z-30 border-b border-line bg-surface/90 backdrop-blur-md"
      >
        <div className="cd-container">
          <ul className="no-scrollbar flex gap-1 overflow-x-auto py-2">
            {FEATURES.map((f) => (
              <li key={f.id}>
                <a
                  href={`#${f.id}`}
                  className="inline-block whitespace-nowrap rounded-pill px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  {f.short}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="cd-container py-12 lg:py-16">
        <div className="space-y-20 lg:space-y-24">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            const bullets = DETAIL[f.id] ?? [];
            return (
              <section key={f.id} id={f.id} aria-labelledby={`${f.id}-heading`} className="scroll-mt-28">
                <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
                  <div>
                    <div className="flex items-center gap-4">
                      <span className="flex size-11 items-center justify-center rounded-card bg-brand-950 text-white shadow-md">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="font-mono text-xs text-muted-soft">{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h2 id={`${f.id}-heading`} className="mt-5 font-display text-2xl font-semibold leading-snug text-brand-950 sm:text-3xl">
                      {f.name}
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted">{f.blurb}</p>
                  </div>
                  <ul className="cd-card divide-y divide-line self-start p-0">
                    {bullets.map((b) => (
                      <li key={b} className="flex items-start gap-3 px-5 py-4 text-sm leading-relaxed text-ink-soft">
                        <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}
        </div>

        <section aria-labelledby="categories-recap" className="mt-20 rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="categories-recap" className="font-display text-xl font-semibold text-brand-950">
            Ten categories, pre-configured with the SLAs institutions actually run
          </h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <li
                key={c.id}
                className="inline-flex items-center gap-2 rounded-pill border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-soft"
              >
                <c.icon className="size-3.5 text-brand-500" aria-hidden />
                {c.name}
                <span className="text-muted-soft">· {c.defaultSlaHours}h</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-muted">
            All names, SLA targets and departments are editable per institution.{' '}
            <Link href="/pricing" className="cd-link">
              See what is included in every plan
            </Link>
            .
          </p>
          <Link href="/signup" className={buttonVariants({ className: 'mt-6' })}>
            Start free
            <ArrowRight aria-hidden />
          </Link>
        </section>
      </div>

      <CtaBand
        title="See it on your own data."
        body="Seed a pilot cohort, rename the categories to match your office structure, and run one department for a term. The SLA report at the end is what convinces committees."
      />
    </>
  );
}
