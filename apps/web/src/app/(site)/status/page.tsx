import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/site/PageHeader';
import { StatusChecker } from '@/components/site/StatusChecker';
import { buildMetadata } from '@/components/site/seo';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'System status',
    description:
      'Live CampusDesk platform status: health of the API and database, response latency from your browser, and recent check history.',
    path: '/status',
  }),
  robots: { index: false, follow: true },
};

export default function StatusPage() {
  return (
    <>
      <PageHeader
        kicker="System status"
        title="Platform health, live"
        lead="Your browser pings the health endpoint directly every 60 seconds — nothing is cached, nothing is stored. If this page shows red while your institution is working normally, the issue may be local to your network; email contact@campusdesk.eu and we will confirm."
      />
      <div className="cd-container py-12 lg:py-16">
        <StatusChecker />
        <p className="mt-8 text-center text-xs text-muted">
          Maintenance windows are announced in-product and by email to institutional admins at least
          72 hours ahead. Past incidents: <Link href="/contact" className="cd-link">ask us</Link> — we
          publish our incident history on request rather than maintaining a page that is usually empty.
        </p>
      </div>
    </>
  );
}
