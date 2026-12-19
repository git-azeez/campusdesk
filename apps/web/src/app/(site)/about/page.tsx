import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Target, Compass, Handshake, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { Prose } from '@/components/site/Prose';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, organizationLd } from '@/components/site/seo';
import { buttonVariants } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/content/site';

export const metadata: Metadata = buildMetadata({
  title: 'About — why we build a service desk for student services',
  description:
    'CampusDesk exists because student services teams in European higher education still run on shared mailboxes. Our mission, principles and how the desk works for a registry team.',
  path: '/about',
});

const PRINCIPLES = [
  {
    icon: Target,
    title: 'The deadline is the product',
    body: 'A student query without a clock is a queue of good intentions. Everything we build — categories, routing, warnings, reports — exists to make the promise "resolved by Friday" visible and keepable.',
  },
  {
    icon: Compass,
    title: 'Honesty over brochureware',
    body: 'We publish the controls we have, not the certifications we lack. We quote in EUR, price per institution, and tell prospects when a well-run mailbox would serve them better than software.',
  },
  {
    icon: Handshake,
    title: 'The institution owns the data',
    body: 'Controllership stays with the university; we process on instruction, sign the DPA without redlines, state plainly where data is stored and offer EU-resident or self-hosted deployment where residency matters, and make leaving — full export, confirmed erasure — as uneventful as arriving.',
  },
  {
    icon: Wrench,
    title: 'Small stack, well operated',
    body: 'PostgreSQL, NestJS, Next.js and Caddy on modest infrastructure. Boring technology, operated carefully, costs less than it saves — which is why the price stays sane for public institutions.',
  },
];

export default function AboutPage() {
  return (
    <>
      <JsonLd data={organizationLd()} />

      <PageHeader
        kicker="About"
        title="Built for the office that answers everyone"
        lead="CampusDesk is a small European software team building one thing properly: the service desk that registries, exams offices and student-services teams have been improvising out of email for twenty years."
      />

      <div className="cd-container py-14 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <Prose>
            <h2 id="mission" className="!mt-0">Mission</h2>
            <p>
              Every European institution we have studied runs student services the same way: a
              shared mailbox, a paper log for grievances, a spreadsheet for exam adjustments, and a
              heroic administrator who remembers everything until they resign. Students experience
              this as silence — a results query sent into an inbox that may or may not be read.
              Staff experience it as drowning.
            </p>
            <p>
              CampusDesk exists to end that arrangement. One queue for every category of student
              need, an SLA clock on each ticket, restricted handling for the sensitive cases, an
              immutable trail for appeals, and term reports a registrar can take to committee
              without a fortnight of collation. Software should not be the interesting part of a
              registry’s day — resolution should be.
            </p>

            <h2>How it works for a registry team</h2>
            <p>
              A typical rollout is deliberately uneventful. Week one: an admin creates the
              institution, renames the ten default categories to local office structures, sets SLA
              targets that match reality (IT at 8 hours, results at 72), and imports students and
              staff by CSV. Week two: one department — usually examinations, because the pain is
              sharpest there — works its queue in CampusDesk while the mailbox stays open in
              parallel. By week four the parallel mailbox is generating almost no traffic, because
              students can see their ticket moving.
            </p>
            <p>
              From then on the registry manages by exception: the queue shows what is about to
              breach, announcements deflect the predictable spikes (results delays, timetable
              changes, enrolment deadlines), and the knowledge base absorbs the questions that used
              to be answered eleven times a day by email. At term end, the metrics endpoint has
              already written the report — volume by category, first-reply and resolution times,
              breach rate, satisfaction — and the conversation with the senate is about staffing and
              process, not about whether the office is trying.
            </p>

            <h2>Who we are</h2>
            <p>
              We are a compact team of product engineers and a cloud security specialist, working
              with design partners across Dutch, German, Irish and French institutions. The product
              is built in the open contract you can read in our documentation, deployed on modest,
              well-operated cloud infrastructure, and priced so that a public college can
              approve it without a tender marathon. We answer our own support email — usually the
              same person who wrote the code you are asking about.
            </p>

            <h2>Contact</h2>
            <p>
              The fastest route is the <Link href="/contact">contact form</Link> — it reaches the
              founding team directly. Or write to{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>; security questions to{' '}
              <a href="mailto:security@campusdesk.eu">security@campusdesk.eu</a>. We reply within
              one business day, which is an SLA we hold ourselves to as strictly as the ones in the
              product.
            </p>
          </Prose>

          <aside aria-labelledby="principles-heading" className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <h2 id="principles-heading" className="font-display text-xl font-semibold text-brand-950">
              What we hold to
            </h2>
            {PRINCIPLES.map((p) => {
              const Icon = p.icon;
              return (
                <article key={p.title} className="cd-card p-5">
                  <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{p.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.body}</p>
                </article>
              );
            })}
            <Link href="/contact" className={buttonVariants({ variant: 'outline', className: 'w-full' })}>
              Talk to the team
              <ArrowRight aria-hidden />
            </Link>
          </aside>
        </div>
      </div>

      <CtaBand />
    </>
  );
}
