'use client';

/**
 * Split auth screen: form on the left, a navy product-proof panel on the right.
 * Shared by /login and /signup so both feel like the same product.
 */
import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, BadgeCheck, Clock3, GraduationCap, Quote, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/cn';

const PROOF = [
  { value: '4h', label: 'median first reply in term time' },
  { value: '92%', label: 'of queries resolved without escalation' },
  { value: '340', label: 'categories, departments and SLAs per tenant' },
];

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  backHref,
  backLabel,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  className?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      {/* ------------------------------------------------------- form side --- */}
      <div className="flex w-full flex-col px-5 py-8 sm:px-8 lg:w-[52%] lg:px-12 lg:py-12 xl:w-[46%]">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2" aria-label="CampusDesk home">
            <span className="flex size-8 items-center justify-center rounded-control bg-brand-600 text-white" aria-hidden>
              <GraduationCap className="size-5" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-brand-950">CampusDesk</span>
          </Link>
          {backHref && (
            <Link href={backHref} className="cd-link inline-flex items-center gap-1 text-xs">
              <ArrowLeft className="size-3.5" aria-hidden />
              {backLabel ?? 'Back'}
            </Link>
          )}
        </div>

        <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10', className)}>
          {eyebrow && (
            <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-brand-600">{eyebrow}</p>
          )}
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-brand-950 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-6">{footer}</div>}
        </div>
      </div>

      {/* ------------------------------------------------------ proof side --- */}
      <aside
        className="relative hidden w-[54%] overflow-hidden bg-navy-gradient text-white lg:flex xl:w-[54%]"
        aria-label="Why institutions use CampusDesk"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-grid-light bg-grid opacity-[0.07]"
          aria-hidden
        />
        <div className="relative flex w-full flex-col justify-between gap-10 px-12 py-14 xl:px-16">
          <div>
            <p className="cd-kicker border-white/25 bg-white/10 text-white">Student services desk</p>
            <h2 className="mt-5 max-w-lg font-display text-4xl font-semibold leading-[1.1] tracking-tight xl:text-[2.9rem]">
              Every student query, answered by the same desk — with the SLA to prove it.
            </h2>
            <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-white/75">
              Syllabus, exams, topics, results, fees, hostel, admissions, library and IT. One queue, one audit trail,
              one report your registry can hand to a committee.
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-6 border-y border-white/15 py-7">
            {PROOF.map((item) => (
              <div key={item.label}>
                <dt className="sr-only">{item.label}</dt>
                <dd>
                  <span className="block font-display text-3xl font-semibold tabular-nums">{item.value}</span>
                  <span className="mt-1 block text-xs leading-snug text-white/65">{item.label}</span>
                </dd>
              </div>
            ))}
          </dl>

          <figure className="max-w-md">
            <Quote className="size-5 text-white/40" aria-hidden />
            <blockquote className="mt-3 text-[0.95rem] leading-relaxed text-white/85">
              “We went from four shared inboxes and a spreadsheet to one queue. The thing that changed the term was the
              SLA report — for the first time we could show the faculty exactly where results queries were stalling.”
            </blockquote>
            <figcaption className="mt-3 text-xs text-white/60">
              Dr Elena Marsh, Registrar · Northfield University
            </figcaption>
          </figure>

          <ul className="grid gap-2.5 text-sm text-white/80 sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent-300" aria-hidden /> Tenant-isolated by design
            </li>
            <li className="flex items-center gap-2">
              <Clock3 className="size-4 text-accent-300" aria-hidden /> Per-category SLA targets
            </li>
            <li className="flex items-center gap-2">
              <BadgeCheck className="size-4 text-accent-300" aria-hidden /> Internal notes students never see
            </li>
            <li className="flex items-center gap-2">
              <GraduationCap className="size-4 text-accent-300" aria-hidden /> Your branding, your categories
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
