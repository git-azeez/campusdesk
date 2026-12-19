import { AuthShell } from '@/components/portal/AuthShell';
import { SignupWizard } from '@/components/portal/SignupWizard';

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="Start free"
      title="Set up your institution’s service desk"
      subtitle="Three steps, about two minutes. You will be the first administrator, and you can rename categories, departments and SLAs to match your registry the moment you are in."
      backHref="/login"
      backLabel="I already have an account"
    >
      <SignupWizard />
    </AuthShell>
  );
}
