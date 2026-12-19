'use client';

/**
 * Three-step institution onboarding.
 *
 *  1. the institution (name, country, website)
 *  2. your administrator account (name, work email, password)
 *  3. review and create
 *
 * `POST /auth/signup` only accepts `{ institutionName, adminEmail, password,
 * fullName, slug? }` (CONTRACT §3), so country and website are applied with a
 * best-effort `PATCH /institution` immediately afterwards — the wizard still
 * succeeds if that second call fails.
 */
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Globe, Sparkles } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, Field, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { isEmail, slugify } from '@/lib/format';
import { useSession } from '@/lib/auth/session';
import { updateInstitution } from '@/lib/api/resources';
import type { FieldErrors } from '@/lib/api/errors';
import { COUNTRIES } from '@/lib/portal/countries';
import { PasswordField } from './PasswordField';

const STEP_LABELS = ['Your institution', 'Your account', 'Review & create'] as const;

const institutionSchema = z.object({
  institutionName: z.string().trim().min(3, 'Enter the full institution name (at least 3 characters)'),
  country: z.string().trim().min(2, 'Select or type your country'),
  website: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(value),
      'Enter a full address, e.g. https://northfield.ac.uk',
    ),
});

const accountSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Enter your full name'),
    adminEmail: z
      .string()
      .trim()
      .min(1, 'Enter your work email address')
      .refine((value) => isEmail(value), 'That does not look like a valid email address'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), 'Include at least one letter and one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'The two passwords do not match',
    path: ['confirmPassword'],
  });

interface WizardState {
  institutionName: string;
  country: string;
  website: string;
  fullName: string;
  adminEmail: string;
  password: string;
  confirmPassword: string;
}

const INITIAL: WizardState = {
  institutionName: '',
  country: 'United Kingdom',
  website: '',
  fullName: '',
  adminEmail: '',
  password: '',
  confirmPassword: '',
};

function issuesToErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function SignupWizard() {
  const router = useRouter();
  const { signup, status } = useSession();

  const [step, setStep] = React.useState(0);
  const [state, setState] = React.useState<WizardState>(INITIAL);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [banner, setBanner] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const slug = React.useMemo(() => slugify(state.institutionName), [state.institutionName]);

  React.useEffect(() => {
    if (status === 'authenticated' && !done) router.replace('/app');
  }, [status, done, router]);

  const set = <K extends keyof WizardState>(key: K, value: WizardState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const validateStep = (index: number): boolean => {
    if (index === 0) {
      const parsed = institutionSchema.safeParse(state);
      if (parsed.success) {
        setErrors({});
        return true;
      }
      setErrors(issuesToErrors(parsed.error));
      return false;
    }
    if (index === 1) {
      const parsed = accountSchema.safeParse(state);
      if (parsed.success) {
        setErrors({});
        return true;
      }
      setErrors(issuesToErrors(parsed.error));
      return false;
    }
    return true;
  };

  const next = () => {
    setBanner(null);
    if (!validateStep(step)) return;
    setStep((prev) => Math.min(prev + 1, 2));
  };

  const back = () => {
    setBanner(null);
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const create = async () => {
    setBanner(null);
    if (!validateStep(0) || !validateStep(1)) {
      setStep(0);
      return;
    }

    setPending(true);
    const result = await signup({
      institutionName: state.institutionName.trim(),
      adminEmail: state.adminEmail.trim(),
      password: state.password,
      fullName: state.fullName.trim(),
      slug: slug || undefined,
    });

    if (!result.ok) {
      setPending(false);
      setErrors(result.fieldErrors);
      setBanner(
        result.message ??
          'We could not create your institution. Check the details below, or sign in if you already have an account.',
      );
      // A duplicate email or slug belongs on the step where it can be fixed.
      if (result.fieldErrors.adminEmail || /email/i.test(result.message ?? '')) setStep(1);
      else if (result.fieldErrors.institutionName || result.fieldErrors.slug) setStep(0);
      return;
    }

    // Best effort: country and website are not part of the signup contract.
    try {
      await updateInstitution({
        ...(state.country.trim() ? { country: state.country.trim() } : {}),
        ...(state.website.trim() ? { website: state.website.trim() } : {}),
      });
    } catch {
      // Non-fatal — the institution exists and the admin is signed in.
    }

    setPending(false);
    setDone(true);
  };

  if (done) {
    return <SuccessScreen institutionName={state.institutionName} onContinue={() => router.replace('/app')} />;
  }

  return (
    <div className="space-y-6">
      <Progress step={step} slug={slug} />

      {banner && <Alert tone="danger" title="We could not create your desk">{banner}</Alert>}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (step < 2) next();
          else void create();
        }}
        className="space-y-5"
      >
        {/* ------------------------------------------------------- step 1 --- */}
        <div className={cn('space-y-4', step !== 0 && 'hidden')}>
          <Field
            label="Institution name"
            htmlFor="signup-institution"
            required
            error={errors.institutionName ?? null}
            hint="The full legal name — it appears on every ticket, announcement and report."
          >
            <Input
              id="signup-institution"
              name="institutionName"
              value={state.institutionName}
              invalid={Boolean(errors.institutionName)}
              leading={<Building2 aria-hidden />}
              placeholder="Northfield University"
              autoComplete="organization"
              onChange={(event) => set('institutionName', event.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Country"
              htmlFor="signup-country"
              required
              error={errors.country ?? null}
              hint="Used for date and term-time defaults."
            >
              <Input
                id="signup-country"
                name="country"
                list="cd-countries"
                value={state.country}
                invalid={Boolean(errors.country)}
                placeholder="United Kingdom"
                autoComplete="country-name"
                onChange={(event) => set('country', event.target.value)}
              />
              <datalist id="cd-countries">
                {COUNTRIES.map((country) => (
                  <option key={country} value={country} />
                ))}
              </datalist>
            </Field>

            <Field
              label="Website"
              htmlFor="signup-website"
              error={errors.website ?? null}
              hint="Optional. Shown on your public desk profile."
            >
              <Input
                id="signup-website"
                name="website"
                type="url"
                inputMode="url"
                value={state.website}
                invalid={Boolean(errors.website)}
                leading={<Globe aria-hidden />}
                placeholder="https://northfield.ac.uk"
                autoComplete="url"
                onChange={(event) => set('website', event.target.value)}
              />
            </Field>
          </div>

          {slug && (
            <p className="rounded-control border border-line bg-canvas/60 px-3 py-2 text-xs text-muted">
              Your desk will be addressed as{' '}
              <code className="font-mono font-semibold text-brand-700">{slug}</code>. You can change the display name
              later in Settings.
            </p>
          )}
        </div>

        {/* ------------------------------------------------------- step 2 --- */}
        <div className={cn('space-y-4', step !== 1 && 'hidden')}>
          <Field
            label="Your full name"
            htmlFor="signup-name"
            required
            error={errors.fullName ?? null}
            hint="Students see this on every reply you send."
          >
            <Input
              id="signup-name"
              name="fullName"
              value={state.fullName}
              invalid={Boolean(errors.fullName)}
              placeholder="Dr Elena Marsh"
              autoComplete="name"
              onChange={(event) => set('fullName', event.target.value)}
            />
          </Field>

          <Field
            label="Work email"
            htmlFor="signup-email"
            required
            error={errors.adminEmail ?? null}
            hint="This becomes the administrator account for your institution."
          >
            <Input
              id="signup-email"
              name="adminEmail"
              type="email"
              inputMode="email"
              value={state.adminEmail}
              invalid={Boolean(errors.adminEmail)}
              placeholder="registrar@northfield.ac.uk"
              autoComplete="email"
              onChange={(event) => set('adminEmail', event.target.value)}
            />
          </Field>

          <PasswordField
            id="signup-password"
            label="Password"
            value={state.password}
            onChange={(value) => set('password', value)}
            error={errors.password ?? null}
            required
            strength
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number."
          />

          <PasswordField
            id="signup-confirm"
            label="Confirm password"
            value={state.confirmPassword}
            onChange={(value) => set('confirmPassword', value)}
            error={errors.confirmPassword ?? null}
            required
            autoComplete="new-password"
          />
        </div>

        {/* ------------------------------------------------------- step 3 --- */}
        <div className={cn('space-y-4', step !== 2 && 'hidden')}>
          <Card>
            <CardBody className="space-y-3">
              <ReviewRow label="Institution" value={state.institutionName} onEdit={() => setStep(0)} />
              <ReviewRow label="Country" value={state.country} onEdit={() => setStep(0)} />
              <ReviewRow label="Website" value={state.website || 'Not provided'} onEdit={() => setStep(0)} />
              <ReviewRow label="Desk address" value={slug ? `/${slug}` : '—'} />
              <div className="cd-divider" aria-hidden />
              <ReviewRow label="Administrator" value={state.fullName} onEdit={() => setStep(1)} />
              <ReviewRow label="Sign-in email" value={state.adminEmail} onEdit={() => setStep(1)} />
            </CardBody>
          </Card>

          <div className="rounded-control border border-brand-200 bg-brand-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
              <Sparkles className="size-4 text-brand-600" aria-hidden />
              What happens next
            </p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-brand-900/80">
              <li>· Your institution is created and you are signed in as its first administrator.</li>
              <li>· Add your departments and ticket categories under Settings — they drive routing and SLAs.</li>
              <li>· Invite staff, then add students (or let them be imported by your registry).</li>
              <li>· Nothing is emailed until you configure SMTP; the desk works without it.</li>
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <Button type="button" variant="ghost" size="md" onClick={back} disabled={step === 0 || pending}>
            <ArrowLeft aria-hidden />
            Back
          </Button>

          {step < 2 ? (
            <Button type="submit" variant="primary" size="md">
              Continue
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button type="submit" variant="primary" size="lg" loading={pending}>
              {pending ? 'Creating your desk…' : 'Create my service desk'}
              {!pending && <Check aria-hidden />}
            </Button>
          )}
        </div>

        <p className="text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/login" className="cd-link">
            Sign in instead
          </Link>
        </p>
      </form>
    </div>
  );
}

function Progress({ step, slug }: { step: number; slug: string }) {
  return (
    <nav aria-label="Signup progress">
      <ol className="flex items-center gap-2">
        {STEP_LABELS.map((label, index) => {
          const complete = index < step;
          const current = index === step;
          return (
            <li key={label} className="flex min-w-0 flex-1 items-center gap-2">
              <span
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-pill text-xs font-semibold transition-colors',
                  complete && 'bg-accent-500 text-white',
                  current && 'bg-brand-600 text-white ring-4 ring-brand-500/15',
                  !complete && !current && 'bg-canvas text-muted-soft ring-1 ring-inset ring-line-strong',
                )}
              >
                {complete ? <Check className="size-3.5" aria-hidden /> : index + 1}
                <span className="sr-only">{complete ? ' (completed)' : current ? ' (current step)' : ''}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block truncate text-xs font-medium',
                    current ? 'text-brand-700' : complete ? 'text-ink-soft' : 'text-muted-soft',
                  )}
                >
                  {label}
                </span>
                {current && slug && (
                  <span className="block truncate font-mono text-2xs text-muted-soft">/{slug}</span>
                )}
              </span>
              {index < STEP_LABELS.length - 1 && (
                <span
                  className={cn('hidden h-px w-6 shrink-0 sm:block', complete ? 'bg-accent-500' : 'bg-line-strong')}
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status" aria-live="polite">
        Step {step + 1} of {STEP_LABELS.length}: {STEP_LABELS[step]}
      </p>
    </nav>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-2xs font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
        <p className="mt-0.5 truncate text-sm font-medium text-ink">{value}</p>
      </div>
      {onEdit && (
        <Button variant="link" size="xs" type="button" onClick={onEdit}>
          Edit
        </Button>
      )}
    </div>
  );
}

function SuccessScreen({ institutionName, onContinue }: { institutionName: string; onContinue: () => void }) {
  return (
    <div className="text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-pill bg-success-soft text-accent-600 ring-1 ring-inset ring-accent/25">
        <CheckCircle2 className="size-7" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl font-semibold tracking-tight text-brand-950">
        {institutionName || 'Your institution'} is live
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
        You are signed in as the first administrator. Your next two moves: add the departments that own queries, then
        set the ticket categories and their SLA hours — everything else routes from those.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Badge tone="accent">
          <Check aria-hidden /> Signed in
        </Badge>
        <Badge tone="brand">Role: Administrator</Badge>
      </div>

      <Button variant="primary" size="lg" className="mt-6 w-full" onClick={onContinue}>
        Go to my service desk
        <ArrowRight aria-hidden />
      </Button>
    </div>
  );
}
