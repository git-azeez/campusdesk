import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { PricingTable } from '@/components/site/PricingTable';
import { Faq } from '@/components/site/Faq';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, softwareApplicationLd, faqPageLd } from '@/components/site/seo';
import { COMPARISON, ALWAYS_INCLUDED, PLANS } from '@/content/pricing';
import { PRICING_FAQ } from '@/content/faq';
import { cn } from '@/lib/cn';

export const metadata: Metadata = buildMetadata({
  title: 'Pricing — per institution in EUR, two months free annually',
  description:
    'CampusDesk pricing in EUR: Essential €199/mo, Institution €449/mo, Multi-campus Group €899/mo — per institution, never per agent. Annual billing gives two months free. Full comparison table, self-hosted licence and what is always included.',
  path: '/pricing',
});

function CellValue({ value }: { value: string | boolean }) {
  if (value === true)
    return <Check className="mx-auto size-4 text-accent-600" aria-label="Included" />;
  if (value === false)
    return <Minus className="mx-auto size-4 text-muted-soft" aria-label="Not included" />;
  return <span className="text-xs font-medium text-ink-soft">{value}</span>;
}

export default function PricingPage() {
  return (
    <>
      <JsonLd data={[softwareApplicationLd(), faqPageLd(PRICING_FAQ)]} />

      <PageHeader
        kicker="Pricing"
        title="Priced per institution. Never per agent, never per ticket."
        lead="Three tiers by enrolled-student headcount, billed in EUR. Annual billing gives you two months free. Every plan includes unlimited staff accounts, all ten service categories and a signed DPA."
      />

      <div className="cd-container py-14 lg:py-20">
        <PricingTable />

        {/* Always included */}
        <section aria-labelledby="included-heading" className="mt-20">
          <h2 id="included-heading" className="text-center font-display text-2xl font-semibold text-brand-950 sm:text-3xl">
            What is always included
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-muted">
            We do not gate the things a student desk cannot function without. Whatever tier you are
            on, these are yours:
          </p>
          <ul className="mx-auto mt-8 grid max-w-3xl gap-x-8 gap-y-3 sm:grid-cols-2">
            {ALWAYS_INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
                <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </section>

        {/* Comparison table */}
        <section aria-labelledby="compare-heading" className="mt-20">
          <h2 id="compare-heading" className="text-center font-display text-2xl font-semibold text-brand-950 sm:text-3xl">
            Honest feature comparison
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-muted">
            Where a feature is missing on a tier, we say so. No asterisks, no "contact us for details"
            on things you can compare yourself.
          </p>

          <div className="cd-table-wrap mt-8">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">
                Feature comparison across the Essential, Institution and Multi-campus Group plans
              </caption>
              <thead>
                <tr className="bg-canvas text-left">
                  <th scope="col" className="w-2/5 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
                    Feature
                  </th>
                  {PLANS.map((p) => (
                    <th key={p.id} scope="col" className="px-4 py-3 text-center">
                      <span className="block text-sm font-semibold text-brand-950">{p.name}</span>
                      <span className="block text-xs font-normal text-muted">€{p.monthlyEur}/mo</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {COMPARISON.map((section) => (
                <tbody key={section.section}>
                  <tr>
                    <th
                      scope="colgroup"
                      colSpan={4}
                      className="border-y border-line bg-brand-50/60 px-4 py-2 text-left text-xs font-semibold uppercase tracking-[0.1em] text-brand-700"
                    >
                      {section.section}
                    </th>
                  </tr>
                  {section.rows.map((row) => (
                    <tr key={row.label} className="transition-colors hover:bg-canvas/60">
                      <th scope="row" className="px-4 py-3 text-left text-sm font-normal text-ink-soft">
                        {row.label}
                      </th>
                      {(['essential', 'institution', 'group'] as const).map((tier) => (
                        <td key={tier} className={cn('px-4 py-3 text-center')}>
                          <CellValue value={row[tier]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>

          <p className="mt-5 text-center text-xs text-muted">
            Need something not listed — an ERP integration, a specific SSO federation, a bespoke
            retention rule? <Link href="/contact" className="cd-link">Ask us before procurement</Link>; we
            would rather say "not yet" than overpromise in a contract.
          </p>
        </section>

        <section aria-label="Pricing FAQ" className="mt-20">
          <Faq items={PRICING_FAQ} title="Pricing questions" />
        </section>
      </div>

      <CtaBand
        title="Start on Essential. Move up when the numbers say so."
        body="Every tier runs the same software — upgrading only lifts the student cap and unlocks routing and reporting depth. Downgrades and exports are equally uneventful: your data leaves with you as JSON/CSV."
      />
    </>
  );
}
