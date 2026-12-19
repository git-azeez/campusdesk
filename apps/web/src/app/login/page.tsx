import * as React from 'react';
import { AuthShell } from '@/components/portal/AuthShell';
import { LoginForm } from '@/components/portal/LoginForm';
import { Skeleton } from '@/components/ui';

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Sign in"
      title="Welcome back to your service desk"
      subtitle="Students raise tickets about syllabus, exams, results, fees, accommodation, admissions, library and IT. Staff triage them against SLAs. Everything is in one place."
      backHref="/"
      backLabel="Marketing site"
    >
      {/* useSearchParams needs a Suspense boundary so this page can stay static. */}
      <React.Suspense fallback={<LoginFormSkeleton />}>
        <LoginForm />
      </React.Suspense>
    </AuthShell>
  );
}

function LoginFormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-[76px] w-full" />
      <Skeleton className="h-[76px] w-full" />
      <Skeleton className="h-[92px] w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
