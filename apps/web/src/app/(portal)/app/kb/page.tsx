'use client';

/** /app/kb — searchable self-service knowledge base. */
import * as React from 'react';
import { BookOpen } from 'lucide-react';
import { PageHeader } from '@/components/portal/PageHeader';
import { ExamplePanel } from '@/components/portal/ExamplePanel';
import { Spinner } from '@/components/ui';
import { useSession } from '@/lib/auth/session';
import { isDeskRole } from '@/lib/portal/nav';
import { KbGrid } from '@/components/portal/content/KbGrid';

export default function KbPage() {
  const { user } = useSession();

  if (!user) {
    return (
      <div className="flex justify-center py-16" role="status" aria-live="polite">
        <Spinner label="Loading the knowledge base" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <PageHeader
        title={<span className="font-display">Knowledge base</span>}
        description={
          isDeskRole(user.role)
            ? 'Self-service answers that deflect tickets. Write the article you wish existed: short answer first, exact forms and deadlines, and what to put in a ticket if it does not cover the student.'
            : 'Answers to the questions the service desk hears most — results, remarks, fees, accommodation and more. If an article does not cover your situation, raise a ticket.'
        }
        actions={
          <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600" aria-hidden>
            <BookOpen className="size-4.5" />
          </span>
        }
      />

      <KbGrid role={user.role} />

      <ExamplePanel example="kb" />
    </div>
  );
}
