import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, Clock, MapPin, MessageSquare, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { ContactForm } from '@/components/site/ContactForm';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, organizationLd } from '@/components/site/seo';
import { SUPPORT_EMAIL, SECURITY_EMAIL } from '@/content/site';

export const metadata: Metadata = buildMetadata({
  title: 'Contact — talk to the team behind CampusDesk',
  description:
    'Contact the CampusDesk team: book a walkthrough, request the security trust pack or the on-prem licence details. One business day response SLA, direct to the founding team.',
  path: '/contact',
});

const SIDE_NOTES = [
  {
    icon: Clock,
    title: 'One business day',
    body: 'Every message becomes a ticket on our own desk with the same SLA discipline we sell. You get a human reply within one business day — not a sequence.',
  },
  {
    icon: MessageSquare,
    title: 'What happens next',
    body: 'Usually a 30-minute walkthrough with a screen, your office structure and the query types that flood your inbox. We will tell you honestly if CampusDesk is overkill for you.',
  },
  {
    icon: MapPin,
    title: 'Based in the EU',
    body: 'The team is in the European Union. The service runs on Google Cloud — us-west1 (Oregon) for the standard hosted plan, with a dedicated EU instance available on request. Your ticket data is processed under an Article 28 DPA — see the security page for the full control set.',
  },
];

export default function ContactPage() {
  return (
    <>
      <JsonLd data={organizationLd()} />

      <PageHeader
        kicker="Contact"
        title="Tell us about your desk"
        lead="Book a walkthrough, request the security trust pack, ask about the self-hosted licence — or just describe the query that floods your inbox every results week."
      />

      <div className="cd-container py-14 lg:py-20">
        <div className="grid items-start gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <ContactForm />

          <aside aria-label="Contact details" className="space-y-4">
            {SIDE_NOTES.map((n) => {
              const Icon = n.icon;
              return (
                <article key={n.title} className="cd-card p-5">
                  <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <h2 className="mt-3 text-sm font-semibold text-ink">{n.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{n.body}</p>
                </article>
              );
            })}
            <article className="cd-card bg-brand-950 p-5 text-white">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Mail className="size-4 text-accent-300" aria-hidden />
                Direct addresses
              </h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-brand-100">
                <li>
                  General & sales: <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-white underline-offset-4 hover:underline">{SUPPORT_EMAIL}</a>
                </li>
                <li>
                  Security & vulnerability reports: <a href={`mailto:${SECURITY_EMAIL}`} className="font-medium text-white underline-offset-4 hover:underline">{SECURITY_EMAIL}</a>
                </li>
                <li>
                  Data protection requests: <a href={`mailto:${SECURITY_EMAIL}`} className="font-medium text-white underline-offset-4 hover:underline">{SECURITY_EMAIL}</a> (marked “GDPR request”)
                </li>
              </ul>
              <Link
                href="/security"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 underline-offset-4 hover:underline"
              >
                Read the security & trust page
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </article>
          </aside>
        </div>
      </div>
    </>
  );
}
