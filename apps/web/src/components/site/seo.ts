/**
 * SEO helpers: per-page Metadata factory and schema.org JSON-LD builders.
 * Pure functions — unit tested in src/components/site/__tests__/seo.test.ts.
 */
import type { Metadata } from 'next';
import { SITE_NAME, SITE_URL } from '@/content/site';
import { PLANS, annualTotal } from '@/content/pricing';
import type { FaqItem } from '@/content/faq';

export interface SeoInput {
  title: string;
  description: string;
  path: string; // e.g. '/' or '/pricing' — canonical is SITE_URL + path
}

export function buildMetadata({ title, description, path }: SeoInput): Metadata {
  const url = `${SITE_URL}${path === '/' ? '' : path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'en_GB',
      url,
      siteName: SITE_NAME,
      title: `${title} · ${SITE_NAME}`,
      description,
    },
    twitter: { card: 'summary', title: `${title} · ${SITE_NAME}`, description },
  };
}

// ------------------------------------------------------------------ JSON-LD --

export function organizationLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    email: 'contact@campusdesk.eu',
    areaServed: 'EU',
    description:
      'CampusDesk builds a multi-tenant student service desk for universities, colleges and schools in the European Union.',
  };
}

export function softwareApplicationLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: SITE_NAME,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Student services desk / helpdesk',
    operatingSystem: 'Web (any modern browser); self-hosted option via Docker)',
    url: SITE_URL,
    publisher: { '@id': `${SITE_URL}/#organization` },
    description:
      'Ticketing, SLA management, announcements, knowledge base and reporting for university and college student services — syllabus, exams, results, fees, admissions, accommodation, library, IT and grievances.',
    offers: PLANS.map((plan) => ({
      '@type': 'Offer',
      name: `${plan.name} plan`,
      price: annualTotal(plan.monthlyEur),
      priceCurrency: 'EUR',
      url: `${SITE_URL}/pricing#${plan.id}`,
      description: `${plan.tagline} ${plan.studentCap}. Annual price (10 months, 2 free).`,
    })),
  };
}

export function faqPageLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

/** Stable serialisation so snapshots in tests and SSR output never drift. */
export function serialiseLd(node: object): string {
  return JSON.stringify(node);
}
