'use client';

/**
 * `/app/tickets/new` — the raise-a-ticket form plus the worked example that
 * shows a model ticket beside a weak one (`EXAMPLES['new-ticket']`).
 */
import { PageHeader } from '@/components/portal/PageHeader';
import { ExamplePanel } from '@/components/portal/ExamplePanel';
import { NewTicketForm } from '@/components/portal/tickets/NewTicketForm';

export default function NewTicketPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Raise a ticket"
        description="Tell the service desk what happened, where and when. The more specific you are, the faster this gets resolved — the worked example below shows exactly what that means."
        crumbs={[
          { label: 'Dashboard', href: '/app' },
          { label: 'Tickets', href: '/app/tickets' },
          { label: 'New ticket' },
        ]}
      />

      <NewTicketForm />

      <ExamplePanel example="new-ticket" defaultOpen />
    </div>
  );
}
