'use client';

import * as React from 'react';
import { Loader2, Check, Rss } from 'lucide-react';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';

type State = 'idle' | 'loading' | 'done' | 'error';

/**
 * Footer newsletter capture. Posts through /api/contact (kind: newsletter) —
 * same honeypot, rate limit and consent handling as the contact form.
 */
export function NewsletterForm() {
  const [email, setEmail] = React.useState('');
  const [state, setState] = React.useState<State>('idle');
  const [message, setMessage] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState('loading');
    setMessage(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'newsletter', email, consent: true, website: '' }),
      });
      if (res.ok) {
        setState('done');
        setMessage('You are on the list. One digest a month, no marketing spam.');
        setEmail('');
        return;
      }
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      setState('error');
      setMessage(data?.message ?? 'That did not go through. Please try again later.');
    } catch {
      setState('error');
      setMessage('Network error — please try again later.');
    }
  }

  if (state === 'done') {
    return (
      <div className="flex items-start gap-2 rounded-control border border-accent/25 bg-success-soft/50 px-3 py-2.5 text-xs leading-relaxed text-accent-700" role="status">
        <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <p>{message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <label htmlFor="newsletter-email" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
        <Rss className="size-3.5 text-brand-500" aria-hidden />
        The Registrar’s Digest
      </label>
      <div className="flex gap-2">
        <Input
          id="newsletter-email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@university.eu"
          value={email}
          invalid={state === 'error'}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === 'error') setState('idle');
          }}
          className="h-9 text-xs"
          aria-describedby="newsletter-help"
        />
        <button
          type="submit"
          disabled={state === 'loading' || !email}
          className={cn(
            'inline-flex h-9 shrink-0 items-center rounded-control bg-brand-600 px-3.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50',
          )}
        >
          {state === 'loading' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : 'Subscribe'}
        </button>
      </div>
      <p id="newsletter-help" className={cn('mt-1.5 text-2xs leading-relaxed', state === 'error' ? 'text-danger' : 'text-muted')} role={state === 'error' ? 'alert' : undefined}>
        {message ?? 'One email a month on running a student desk: SLA benchmarks, GDPR notes, product changes.'}
      </p>
    </form>
  );
}
