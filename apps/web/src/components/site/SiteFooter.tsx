'use client';

import * as React from 'react';
import Link from 'next/link';
import { Mail, Activity, ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui';
import { FOOTER_COLUMNS, SITE_URL, SUPPORT_EMAIL } from '@/content/site';
import { Logo } from './Logo';
import { NewsletterForm } from './NewsletterForm';

/**
 * Site footer: four link columns, newsletter capture, legal line.
 * Server component — only the newsletter form is interactive.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line bg-surface">
      <div className="cd-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-muted">
              The student services desk for European higher education. Every query — syllabus, exams,
              results, fees, accommodation — in one SLA-tracked queue, hosted on Google Cloud.
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              <Mail className="size-4 shrink-0 text-brand-500" aria-hidden />
              <a href={`mailto:${SUPPORT_EMAIL}`} className="cd-link">
                {SUPPORT_EMAIL}
              </a>
            </p>
            <div className="mt-6">
              <NewsletterForm />
            </div>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft">
                {col.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted transition-colors hover:text-brand-700"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="cd-divider mt-12" />

        <div className="mt-6 flex flex-col gap-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} CampusDesk · <span className="font-medium text-ink-soft">{SITE_URL.replace('https://', '')}</span> ·
            Built in the European Union.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/legal/terms" className="transition-colors hover:text-brand-700">
              Terms
            </Link>
            <Link href="/legal/privacy" className="transition-colors hover:text-brand-700">
              Privacy
            </Link>
            <Link href="/legal/dpa" className="transition-colors hover:text-brand-700">
              DPA
            </Link>
            <Link href="/status" className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-700">
              <Activity className="size-3.5" aria-hidden />
              System status
            </Link>
            <Link href="/contact" className={buttonVariants({ variant: 'secondary', size: 'xs' })}>
              Talk to us
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
