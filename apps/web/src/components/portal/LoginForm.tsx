'use client';

/**
 * Sign-in form.
 *
 * Emails are unique *per institution* (Prisma `@@unique([institutionId, email])`),
 * so the same address can exist at two tenants. The optional institution code
 * resolves that; when the API answers 400 asking for it we surface the request
 * inline next to the field rather than as a generic banner.
 */
import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { AlertCircle, ArrowRight, Building2, Mail } from 'lucide-react';
import { Alert, Button, Field, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { isEmail } from '@/lib/format';
import { useSession } from '@/lib/auth/session';
import type { FieldErrors } from '@/lib/api/errors';
import { PasswordField } from './PasswordField';
import { DemoAccountsPanel } from './DemoAccountsPanel';
import type { DemoAccount } from '@/lib/portal/demoAccounts';

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your university email address')
    .refine((value) => isEmail(value), 'That does not look like a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  institutionCode: z.string().trim().optional(),
});

/** Only in-app destinations are honoured — never an absolute URL from a query string. */
export function safeNextPath(raw: string | null, fallback = '/app'): string {
  if (!raw) return fallback;
  if (!raw.startsWith('/')) return fallback;
  if (raw.startsWith('//')) return fallback;
  if (!raw.startsWith('/app')) return fallback;
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));
  const { login, status } = useSession();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [institutionCode, setInstitutionCode] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [banner, setBanner] = React.useState<{ title: string; message: string } | null>(null);
  const [needsInstitutionCode, setNeedsInstitutionCode] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const codeRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, router, next]);

  /** Per-field message, or null when the field is valid. */
  const validateField = (name: 'email' | 'password', value: string): string | null => {
    if (name === 'email') {
      if (!value.trim()) return 'Enter your university email address';
      if (!isEmail(value)) return 'That does not look like a valid email address';
      return null;
    }
    return value ? null : 'Enter your password';
  };

  const setFieldError = (field: string, message: string | null) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBanner(null);

    const parsed = schema.safeParse({ email, password, institutionCode });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'form';
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setPending(true);

    const result = await login({
      email: parsed.data.email,
      password: parsed.data.password,
      institutionCode: parsed.data.institutionCode,
    });

    setPending(false);

    if (result.ok) {
      router.replace(next);
      return;
    }

    setErrors(result.fieldErrors);

    // The API asks for the tenant when an email exists at more than one institution.
    const asksForTenant =
      result.status === 400 &&
      (Boolean(result.fieldErrors.institutionCode) ||
        Boolean(result.fieldErrors.email) ||
        /institution|tenant|more than one|ambiguous/i.test(result.message ?? ''));

    if (asksForTenant) {
      setNeedsInstitutionCode(true);
      setBanner({
        title: 'Which institution is this?',
        message:
          result.message ??
          'That email exists at more than one institution. Add your institution code (the slug in your CampusDesk URL) and try again.',
      });
      // Focus the field the user actually needs to fill.
      requestAnimationFrame(() => codeRef.current?.focus());
      return;
    }

    setBanner({
      title: result.status === 0 ? 'Cannot reach the service desk' : 'Sign-in failed',
      message: result.message ?? 'Check your email and password and try again.',
    });
  };

  const applyDemo = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setInstitutionCode(account.institutionCode ?? '');
    setErrors({});
    setBanner(null);
  };

  return (
    <div className="space-y-6">
      {banner && (
        <Alert tone="danger" title={banner.title}>
          {banner.message}
        </Alert>
      )}

      <form onSubmit={submit} noValidate className="space-y-4" aria-describedby={banner ? 'login-error' : undefined}>
        <span id="login-error" className="sr-only" role="status" aria-live="assertive">
          {banner ? `${banner.title}. ${banner.message}` : ''}
        </span>

        <Field
          label="Email address"
          htmlFor="login-email"
          required
          error={errors.email ?? null}
          hint="Use the address your institution issued — not a personal one."
        >
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="you@northfield.test"
            value={email}
            invalid={Boolean(errors.email)}
            leading={<Mail aria-hidden />}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setFieldError('email', validateField('email', email))}
          />
        </Field>

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          required
          autoComplete="current-password"
          error={errors.password ?? null}
          onBlur={() => setFieldError('password', validateField('password', password))}
        />

        <div
          className={cn(
            'rounded-control border p-3 transition-colors',
            needsInstitutionCode ? 'border-warn/40 bg-warn-soft/40' : 'border-line bg-canvas/50',
          )}
        >
          <Field
            label="Institution code"
            htmlFor="login-institution-code"
            error={errors.institutionCode ?? null}
            hint={
              needsInstitutionCode
                ? 'Required — your email exists at more than one institution.'
                : 'Optional. Only needed if the same email exists at two institutions.'
            }
          >
            <Input
              id="login-institution-code"
              ref={codeRef}
              name="institutionCode"
              type="text"
              autoComplete="organization"
              placeholder="northfield"
              value={institutionCode}
              invalid={Boolean(errors.institutionCode)}
              leading={<Building2 aria-hidden />}
              onChange={(event) => setInstitutionCode(event.target.value)}
            />
          </Field>
        </div>

        <Button type="submit" variant="primary" size="lg" className="w-full" loading={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
          {!pending && <ArrowRight aria-hidden />}
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-center text-sm text-muted">
          <AlertCircle className="size-3.5 text-muted-soft" aria-hidden />
          New institution?{' '}
          <Link href="/signup" className="cd-link">
            Create your service desk
          </Link>
        </p>
      </form>

      <DemoAccountsPanel onUse={applyDemo} />
    </div>
  );
}
