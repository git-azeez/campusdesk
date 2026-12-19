'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Server } from 'lucide-react';
import { Badge, SegmentedControl, buttonVariants } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  PLANS,
  ONPREM,
  annualEffectiveMonthly,
  annualTotal,
  formatEur,
  type BillingPeriod,
} from '@/content/pricing';

/**
 * Pricing cards with a monthly/annual toggle. Annual = 10 × monthly (two
 * months free); the maths lives in src/content/pricing.ts and is unit tested.
 */
export function PricingTable({ compact = false }: { compact?: boolean }) {
  const [period, setPeriod] = React.useState<BillingPeriod>('monthly');
  const annual = period === 'annual';

  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <SegmentedControl<BillingPeriod>
          options={[
            { value: 'monthly', label: 'Monthly' },
            { value: 'annual', label: 'Annual — 2 months free' },
          ]}
          value={period}
          onChange={setPeriod}
        />
        <p className="text-xs text-muted" aria-live="polite">
          {annual
            ? 'Billed once per year in EUR. The price shown is the effective monthly cost.'
            : 'Billed monthly in EUR, cancel any time. Prices exclude VAT.'}
        </p>
      </div>

      <div className="mt-10 grid items-start gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const shown = annual ? annualEffectiveMonthly(plan.monthlyEur) : plan.monthlyEur;
          return (
            <article
              key={plan.id}
              id={plan.id}
              className={cn(
                'cd-card relative flex h-full flex-col p-6 transition-shadow',
                plan.featured && 'border-brand-300 shadow-md ring-1 ring-brand-200 lg:-mt-4 lg:mb-4',
              )}
            >
              {plan.featured && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge tone="brand">Most chosen by universities</Badge>
                </span>
              )}
              <h3 className="font-display text-xl font-semibold text-brand-950">{plan.name}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{plan.tagline}</p>

              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-semibold tabular-nums text-brand-950">
                  {formatEur(shown)}
                </span>
                <span className="text-sm text-muted">/ month</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                {annual ? (
                  <>
                    {formatEur(annualTotal(plan.monthlyEur))} billed annually · save{' '}
                    {formatEur(plan.monthlyEur * 2)}
                  </>
                ) : (
                  plan.studentCap
                )}
              </p>
              {!annual && (
                <p className="mt-0.5 text-xs text-muted-soft">{plan.studentCap}</p>
              )}

              <Link
                href={plan.ctaHref}
                className={cn(buttonVariants({ variant: plan.featured ? 'primary' : 'outline', className: 'mt-6 w-full' }))}
              >
                {plan.ctaLabel}
              </Link>

              {!compact && (
                <ul className="mt-6 space-y-2.5 border-t border-line pt-6">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
                      <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                      {h}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>

      {!compact && (
        <article className="cd-card mt-5 flex flex-col gap-6 border-dashed p-6 lg:flex-row lg:items-center">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-brand-950 text-white">
            <Server className="size-5" aria-hidden />
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-xl font-semibold text-brand-950">{ONPREM.name}</h3>
              <Badge tone="dark">{ONPREM.priceLabel}</Badge>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{ONPREM.tagline}</p>
            <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {ONPREM.points.map((p) => (
                <li key={p} className="flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
                  <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <Link href={ONPREM.ctaHref} className={buttonVariants({ variant: 'outline', className: 'shrink-0 lg:self-start' })}>
            {ONPREM.ctaLabel}
          </Link>
        </article>
      )}
    </div>
  );
}
