'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail, AlertTriangle } from 'lucide-react';
import { Button, Checkbox, Field, Input, Select, Textarea } from '@/components/ui';
import { contactSchema, ROLES, type ContactInput } from '@/content/contact';
import { SUPPORT_EMAIL } from '@/content/site';
import { cn } from '@/lib/cn';

type FieldErrors = Partial<Record<keyof ContactInput, string>>;

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string; fallbackEmail?: string; status?: number };

/**
 * Contact form: client-side zod validation for instant feedback, authoritative
 * re-validation in POST /api/contact. Honeypot `website` is visually hidden
 * from humans but present for bots.
 */
export function ContactForm() {
  const [values, setValues] = React.useState({
    name: '',
    email: '',
    institution: '',
    role: '',
    message: '',
    website: '',
  });
  const [consent, setConsent] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [state, setState] = React.useState<SubmitState>({ kind: 'idle' });

  function set<K extends keyof typeof values>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (e[key as keyof FieldErrors] ? { ...e, [key]: undefined } : e));
    if (state.kind === 'error') setState({ kind: 'idle' });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = contactSchema.safeParse({ ...values, consent });
    if (!result.success) {
      const flat = result.error.flatten();
      const next: FieldErrors = {};
      for (const [key, msgs] of Object.entries(flat.fieldErrors)) {
        if (msgs?.[0]) next[key as keyof FieldErrors] = msgs[0];
      }
      setErrors(next);
      setState({ kind: 'error', message: 'Please fix the highlighted fields and send again.' });
      return;
    }
    setErrors({});
    setState({ kind: 'sending' });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'message', ...values, consent }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        fallbackEmail?: string;
        fieldErrors?: Record<string, string[]>;
      } | null;
      if (res.ok) {
        setState({ kind: 'sent' });
        return;
      }
      if (data?.fieldErrors) {
        const next: FieldErrors = {};
        for (const [key, msgs] of Object.entries(data.fieldErrors)) {
          if (msgs?.[0]) next[key as keyof FieldErrors] = msgs[0];
        }
        setErrors(next);
      }
      setState({
        kind: 'error',
        message: data?.message ?? 'Something went wrong. Please try again.',
        fallbackEmail: data?.fallbackEmail,
        status: res.status,
      });
    } catch {
      setState({
        kind: 'error',
        message: 'We could not reach the server.',
        fallbackEmail: SUPPORT_EMAIL,
      });
    }
  }

  if (state.kind === 'sent') {
    return (
      <div
        className="cd-card flex flex-col items-start gap-4 border-accent/25 p-8"
        role="status"
        aria-live="polite"
      >
        <span className="flex size-12 items-center justify-center rounded-card bg-success-soft text-accent-700">
          <CheckCircle2 className="size-6" aria-hidden />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold text-brand-950">Message received</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Thank you — your message is ticketed on our own desk with a one-business-day SLA. A
            human from the founding team will reply to your institutional address, usually with
            questions about your office structure rather than a brochure.
          </p>
          <p className="mt-3 text-sm text-muted">
            Meanwhile, you can <Link href="/signup" className="cd-link">create your institution</Link>{' '}
            and click through the product with seeded demo data.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="cd-card space-y-5 p-6 sm:p-8" aria-labelledby="contact-form-heading">
      <h2 id="contact-form-heading" className="sr-only">
        Contact form
      </h2>

      {state.kind === 'error' && (
        <div
          className="flex items-start gap-3 rounded-control border border-danger/25 bg-danger-soft/50 px-4 py-3 text-sm text-danger"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">{state.message}</p>
            {state.fallbackEmail && (
              <p className="mt-1 text-danger/90">
                You can also email us directly at{' '}
                <a href={`mailto:${state.fallbackEmail}`} className="font-medium underline underline-offset-4">
                  {state.fallbackEmail}
                </a>{' '}
                — we read it within one business day.
              </p>
            )}
            {state.status === 429 && (
              <p className="mt-1 text-danger/90">
                Our anti-spam limit allows 5 messages per hour per address.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" required htmlFor="cf-name" error={errors.name}>
          <Input
            id="cf-name"
            name="name"
            autoComplete="name"
            placeholder="Dr. Mira Halvorsen"
            value={values.name}
            invalid={!!errors.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </Field>
        <Field
          label="Work email"
          required
          htmlFor="cf-email"
          error={errors.email}
          hint="Please use your institutional address — it helps us route your message."
        >
          <Input
            id="cf-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="m.halvorsen@aldenburg.ac.eu"
            value={values.email}
            invalid={!!errors.email}
            onChange={(e) => set('email', e.target.value)}
          />
        </Field>
        <Field label="Institution" required htmlFor="cf-institution" error={errors.institution}>
          <Input
            id="cf-institution"
            name="institution"
            autoComplete="organization"
            placeholder="Aldenburg University"
            value={values.institution}
            invalid={!!errors.institution}
            onChange={(e) => set('institution', e.target.value)}
          />
        </Field>
        <Field label="Your role" htmlFor="cf-role" error={errors.role}>
          <Select
            id="cf-role"
            name="role"
            placeholder="Select a role (optional)"
            value={values.role}
            onChange={(e) => set('role', e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        label="How can we help?"
        required
        htmlFor="cf-message"
        error={errors.message}
        hint="Student headcount, office structure, the query that keeps recurring — whatever is useful."
      >
        <Textarea
          id="cf-message"
          name="message"
          rows={5}
          placeholder="We are a 9,000-student university of applied sciences. The exams office currently handles ~400 emails a week from a shared mailbox…"
          value={values.message}
          invalid={!!errors.message}
          onChange={(e) => set('message', e.target.value)}
        />
      </Field>

      {/* Honeypot — hidden from humans, irresistible to bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="cf-website">Website</label>
        <input
          id="cf-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => set('website', e.target.value)}
        />
      </div>

      <Checkbox
        id="cf-consent"
        checked={consent}
        onChange={(e) => {
          setConsent(e.target.checked);
          setErrors((prev) => ({ ...prev, consent: undefined }));
          if (state.kind === 'error') setState({ kind: 'idle' });
        }}
        label={
          <>
            I agree that CampusDesk may store and process the details above to answer my enquiry,
            as described in the <Link href="/legal/privacy" className="cd-link">privacy notice</Link>.
          </>
        }
        description="Required. We never add you to marketing lists without a separate opt-in."
      />
      {errors.consent && (
        <p className="-mt-3 text-xs font-medium text-danger" role="alert">
          {errors.consent}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          Or email <a href={`mailto:${SUPPORT_EMAIL}`} className="cd-link">{SUPPORT_EMAIL}</a> directly.
        </p>
        <Button type="submit" size="lg" loading={state.kind === 'sending'} className={cn('sm:min-w-44')}>
          {state.kind === 'sending' ? 'Sending…' : 'Send message'}
        </Button>
      </div>
    </form>
  );
}
