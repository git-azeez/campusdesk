/**
 * Pricing data + the (pure, tested) billing maths.
 * Annual billing = 10 × the monthly price, i.e. two months free. The monthly
 * figure shown on the annual toggle is the effective per-month price.
 */

export type BillingPeriod = 'monthly' | 'annual';

/** Annual plans are billed as 10 months — two months free. */
export const ANNUAL_BILLED_MONTHS = 10;

export function annualTotal(monthlyEur: number): number {
  return monthlyEur * ANNUAL_BILLED_MONTHS;
}

/** Effective per-month price when billed annually (rounded to whole euros). */
export function annualEffectiveMonthly(monthlyEur: number): number {
  return Math.round((monthlyEur * ANNUAL_BILLED_MONTHS) / 12);
}

export function formatEur(amount: number): string {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export interface Plan {
  id: string;
  name: string;
  monthlyEur: number;
  tagline: string;
  studentCap: string;
  featured?: boolean;
  ctaLabel: string;
  ctaHref: string;
  highlights: string[];
}

export const PLANS: Plan[] = [
  {
    id: 'essential',
    name: 'Essential',
    monthlyEur: 199,
    tagline: 'For a single college or faculty replacing a shared inbox.',
    studentCap: 'Up to 3,000 enrolled students',
    ctaLabel: 'Start free',
    ctaHref: '/signup',
    highlights: [
      'Unlimited tickets and staff accounts',
      'All ten service categories with per-category SLAs',
      'Announcements and knowledge base',
      'Core reporting: volume, resolution time, satisfaction',
      'Google Cloud hosting, daily backups, email support',
    ],
  },
  {
    id: 'institution',
    name: 'Institution',
    monthlyEur: 449,
    tagline: 'For a full university registry running every desk on one queue.',
    studentCap: 'Up to 15,000 enrolled students',
    featured: true,
    ctaLabel: 'Start free',
    ctaHref: '/signup',
    highlights: [
      'Everything in Essential',
      'Department-level routing and internal notes',
      'Restricted grievance handling with audit trail',
      'SLA breach alerts and trend reporting',
      'Student data import (CSV) and SSO-readiness',
      'Priority support, 1 business day',
    ],
  },
  {
    id: 'group',
    name: 'Multi-campus Group',
    monthlyEur: 899,
    tagline: 'For university groups and institutions above 15,000 students.',
    studentCap: 'Unlimited students and campuses',
    ctaLabel: 'Talk to us',
    ctaHref: '/contact',
    highlights: [
      'Everything in Institution',
      'Multiple institutions under one administrative group',
      'Cross-campus reporting and category templates',
      'Custom retention and data-residency settings',
      'Named onboarding lead, migration assistance',
      '99.5% uptime target with status page',
    ],
  },
];

export const ONPREM = {
  id: 'onprem',
  name: 'Self-hosted / On-premises',
  priceLabel: 'From €6,000 per year',
  tagline:
    'Run CampusDesk inside your own infrastructure — a single VM and PostgreSQL is enough. Source-escrow licence, your SMTP, your backups, your audit team.',
  points: [
    'Docker Compose deployment on your GCP, Azure, AWS or bare metal',
    'Data never leaves your tenancy; you control encryption keys and retention',
    'Licence includes upgrades for 12 months and email support',
    'Optional annual on-site review of the audit trail and configuration',
  ],
  ctaLabel: 'Request the on-prem pack',
  ctaHref: '/contact',
};

export interface ComparisonRow {
  label: string;
  essential: string | boolean;
  institution: string | boolean;
  group: string | boolean;
}

export const COMPARISON: { section: string; rows: ComparisonRow[] }[] = [
  {
    section: 'Ticketing',
    rows: [
      { label: 'Tickets, comments and attachments', essential: 'Unlimited', institution: 'Unlimited', group: 'Unlimited' },
      { label: 'Service categories with per-category SLA', essential: true, institution: true, group: true },
      { label: 'Department-level routing', essential: false, institution: true, group: true },
      { label: 'Internal notes (staff-only)', essential: true, institution: true, group: true },
      { label: 'Restricted grievance visibility', essential: false, institution: true, group: true },
      { label: 'Student reopen window (7 days)', essential: true, institution: true, group: true },
    ],
  },
  {
    section: 'Communication',
    rows: [
      { label: 'Announcements (all / per department)', essential: true, institution: true, group: true },
      { label: 'Pinned and expiring announcements', essential: false, institution: true, group: true },
      { label: 'Knowledge base with view counts', essential: true, institution: true, group: true },
      { label: 'In-app notifications', essential: true, institution: true, group: true },
      { label: 'Custom SMTP / white-label email', essential: false, institution: true, group: true },
    ],
  },
  {
    section: 'Reporting & admin',
    rows: [
      { label: 'Queue metrics and satisfaction scores', essential: true, institution: true, group: true },
      { label: 'SLA breach alerts', essential: false, institution: true, group: true },
      { label: 'Created-vs-resolved trend export', essential: false, institution: true, group: true },
      { label: 'Cross-campus consolidated reporting', essential: false, institution: false, group: true },
      { label: 'Student/staff CSV import', essential: false, institution: true, group: true },
      { label: 'Audit trail (ticket events)', essential: true, institution: true, group: true },
    ],
  },
  {
    section: 'Platform',
    rows: [
      { label: 'Data residency options (dedicated EU instance or self-hosted, on request)', essential: true, institution: true, group: true },
      { label: 'Tenant isolation, server-enforced', essential: true, institution: true, group: true },
      { label: 'Daily backups, 30-day retention', essential: true, institution: true, group: true },
      { label: 'Custom data-retention policy', essential: false, institution: false, group: true },
      { label: 'DPA and sub-processor list', essential: true, institution: true, group: true },
      { label: 'Self-hosted deployment', essential: 'Add-on', institution: 'Add-on', group: 'Included' },
      { label: 'Support', essential: 'Email, 3 days', institution: 'Priority, 1 day', group: 'Named lead, 4 hours' },
    ],
  },
];

export const ALWAYS_INCLUDED: string[] = [
  'Unlimited staff and admin accounts — we never price per agent',
  'All ten service categories, fully renameable per institution',
  'Student, staff, admin and platform roles, enforced server-side',
  'TLS 1.2+ in transit, encrypted storage at rest, GDPR transfer safeguards (SCCs) on the hosted plan',
  'Announcements, knowledge base and in-app notifications',
  'Soft deletes with undo — nothing is permanently destroyed by accident',
  'GDPR data-subject export and erasure workflows',
  'A signed Data Processing Agreement with every plan',
];
