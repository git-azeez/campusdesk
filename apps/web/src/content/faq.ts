/** Home-page FAQ. ids double as the accordion region ids (aria-controls). */
export interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export const HOME_FAQ: FaqItem[] = [
  {
    id: 'faq-what-is',
    q: 'What exactly is CampusDesk?',
    a: 'A multi-tenant student service desk. Students raise tickets about syllabus, exams, results, registration, fees, admissions, accommodation, library, IT or grievances; your staff resolve them against per-category SLAs; admins publish announcements and maintain a knowledge base. It replaces the shared mailbox that student services usually runs on.',
  },
  {
    id: 'faq-who-uses',
    q: 'Who uses it inside an institution?',
    a: 'Typically the registry or student-services office owns the queue, with departments — exams, finance, accommodation, IT, library — working their own categories. Students only ever see their own tickets. Administrators manage users, categories and institution settings. Roles are enforced server-side, not hidden in the UI.',
  },
  {
    id: 'faq-data',
    q: 'Where does our data live?',
    a: 'On Google Cloud. The standard hosted plan runs in us-west1 (Oregon, USA), which for EU institutions is a third-country transfer under GDPR — covered by Standard Contractual Clauses (Module 2, controller-to-processor) and the technical measures on our security page. If you need EU residency, a dedicated instance in europe-west1 (St. Ghislain, Belgium) is provisioned on request, or a self-hosted licence lets you run the whole stack — NestJS, PostgreSQL, Next.js behind Caddy — inside your own infrastructure.',
  },
  {
    id: 'faq-migration',
    q: 'How long does rollout take?',
    a: 'A single college is usually live within a week: create the institution, import students and staff by CSV, adjust category names and SLA targets, and open the desk. Multi-campus groups typically plan a pilot term with one campus before switching the others over.',
  },
  {
    id: 'faq-pricing',
    q: 'How is pricing calculated?',
    a: 'Per institution, per month, tiered by enrolled-student count — never per agent or per ticket. Annual billing gives you two months free. Every plan includes unlimited tickets, unlimited staff accounts, all categories, announcements, the knowledge base and the DPA.',
  },
  {
    id: 'faq-gdpr',
    q: 'Is CampusDesk GDPR-ready?',
    a: 'Yes, in the concrete sense: we sign a GDPR Article 28 DPA, process only on your documented instructions, keep tenant data isolated, log every ticket state change for audit, support data-subject export and erasure, and retain data only for the period you set. We do not sell data, run ad tech or use ticket content to train models.',
  },
  {
    id: 'faq-certifications',
    q: 'Do you hold ISO 27001 or SOC 2 certification?',
    a: 'Not currently, and we will not pretend otherwise. Instead our security page lists the actual controls: Google Cloud hosting with published regions and SCC-backed transfers, TLS 1.2+, encrypted disks, 15-minute access tokens with rotating hashed refresh tokens, server-enforced tenant isolation, immutable ticket event logs, daily backups with 30-day retention, and a published sub-processor list.',
  },
  {
    id: 'faq-trial',
    q: 'Can we try it before procurement?',
    a: 'Yes. Start free creates your institution immediately — no card, no sales call. Seed it with a pilot cohort, run one department for a term, and bring the SLA and satisfaction reports to your procurement committee. That evidence is usually what closes the decision internally.',
  },
];

export const PRICING_FAQ: FaqItem[] = [
  {
    id: 'pfaq-student-count',
    q: 'How do you count enrolled students?',
    a: 'Headcount of active students at your institution at the start of each term. Exchange students count; alumni, applicants and withdrawn students do not. If you cross a tier boundary mid-year we pro-rate — we do not back-bill.',
  },
  {
    id: 'pfaq-annual',
    q: 'How does annual billing work?',
    a: 'You are invoiced once for ten months at your tier price — two months free — and the toggle above shows the effective monthly figure. Annual invoices are issued in EUR and reference your DPA.',
  },
  {
    id: 'pfaq-agents',
    q: 'Do you charge per staff member?',
    a: 'No. Every plan includes unlimited student, staff and admin accounts. We price per institution by student headcount, because that reflects the load your desk actually carries, not how many people you let work the queue.',
  },
  {
    id: 'pfaq-onprem',
    q: 'What does the self-hosted licence include?',
    a: 'The full stack as Docker Compose files, a perpetual-use licence for one production environment, twelve months of upgrades, email support and optional configuration review. You provide the VM, PostgreSQL and SMTP; we provide the software and the runbook.',
  },
  {
    id: 'pfaq-cancel',
    q: 'What happens if we cancel?',
    a: 'Your data stays accessible read-only for 90 days and you can export tickets, comments and metrics as JSON/CSV at any point. On written request we erase the tenant within 30 days and confirm erasure in writing, per the DPA.',
  },
  {
    id: 'pfaq-vat',
    q: 'Are prices inclusive of VAT?',
    a: 'No. Listed prices exclude VAT. EU institutions with a valid VAT number are invoiced under the reverse-charge mechanism where applicable; we collect country and VAT ID at billing time.',
  },
];
