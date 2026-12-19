import type { Metadata } from 'next';
import Link from 'next/link';
import { Globe, Lock, KeyRound, ShieldCheck, ScrollText, DatabaseBackup, Fingerprint, Layers } from 'lucide-react';
import { PageHeader } from '@/components/site/PageHeader';
import { Prose } from '@/components/site/Prose';
import { CtaBand } from '@/components/site/CtaBand';
import { JsonLd } from '@/components/site/JsonLd';
import { buildMetadata, organizationLd } from '@/components/site/seo';
import { SUPPORT_EMAIL, SECURITY_EMAIL, UPDATED_AT } from '@/content/site';
import { cn } from '@/lib/cn';

export const metadata: Metadata = buildMetadata({
  title: 'Security & trust — data residency, GDPR posture, encryption, isolation',
  description:
    'The concrete CampusDesk security controls: Google Cloud hosting with published regions and SCC-backed transfers, TLS 1.2+, encrypted storage, 15-minute access tokens with rotating hashed refresh tokens, server-enforced tenant isolation, immutable audit trails, daily backups and a published sub-processor list. No certification claims we cannot back.',
  path: '/security',
});

const PILLARS = [
  { id: 'residency', icon: Globe, title: 'Data residency & hosting' },
  { id: 'gdpr', icon: ShieldCheck, title: 'GDPR posture' },
  { id: 'encryption', icon: Lock, title: 'Encryption' },
  { id: 'access', icon: KeyRound, title: 'Identity & access' },
  { id: 'isolation', icon: Layers, title: 'Tenant isolation' },
  { id: 'audit', icon: ScrollText, title: 'Audit trail' },
  { id: 'backup', icon: DatabaseBackup, title: 'Backup & restore' },
  { id: 'subprocessors', icon: Fingerprint, title: 'Sub-processors' },
];

export default function SecurityPage() {
  return (
    <>
      <JsonLd data={organizationLd()} />

      <PageHeader
        kicker="Security & trust"
        title="The controls, stated plainly"
        lead="This page describes what CampusDesk actually implements, in the terms your IT security team will check it against. Where we have not done something — a certification, a region, an integration — we say so explicitly."
      />

      <div className="cd-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="Security sections" className="lg:sticky lg:top-24 lg:self-start">
            <ul className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {PILLARS.map((p) => (
                <li key={p.id}>
                  <a
                    href={`#${p.id}`}
                    className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted transition-colors hover:bg-brand-50 hover:text-brand-700"
                  >
                    <p.icon className="size-4 shrink-0 text-brand-500" aria-hidden />
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <Prose className="lg:max-w-none">
            <div className="rounded-card border border-warn/30 bg-warn-soft/40 px-5 py-4 text-sm leading-relaxed text-[#7A5208]">
              <strong className="text-[#5C3D05]">Certifications.</strong> CampusDesk does not
              currently hold ISO 27001, SOC 2 or any equivalent certification, and we will not imply
              otherwise in a procurement questionnaire. What follows is the implemented control set;
              our <Link href="/legal/dpa">Article 28 DPA</Link> makes the processor commitments
              contractual. Reports, configurations and walkthroughs are available to your security
              team on request via <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>.
            </div>

            <section id="residency" aria-labelledby="residency-h" className="scroll-mt-28">
              <h2 id="residency-h">Data residency & hosting</h2>
              <ul>
                <li>
                  The standard hosted plan runs on <strong>Google Cloud us-west1 (Oregon, USA)</strong>:
                  all production data — PostgreSQL, uploaded attachments and application logs — is
                  stored there, with database backups in a region-separate Cloud Storage bucket.
                  For EU institutions this is a third-country transfer under GDPR, and it is
                  safeguarded as described under <em>GDPR posture</em> below.
                </li>
                <li>
                  Institutions that require EU residency have two options: a{' '}
                  <strong>dedicated EU instance</strong> hosted in <strong>europe-west1
                  (St. Ghislain, Belgium)</strong>, provisioned on request as a paid deployment and
                  quoted individually, with compute and backups kept in EU regions; or the{' '}
                  <strong>self-hosted licence</strong> below.
                </li>
                <li>
                  The platform runs as a small, auditable stack: NestJS API, PostgreSQL 16, Next.js
                  web front end and Caddy as TLS terminator/reverse proxy, deployed with Docker
                  Compose on dedicated VMs. There is no serverless fan-out to opaque third-party
                  runtimes.
                </li>
                <li>
                  Caddy enforces HTTPS-only with automatic ACME certificates, HSTS and TLS 1.2 as the
                  minimum version; plain HTTP is redirected at the edge.
                </li>
                <li>
                  Institutions that cannot use shared hosting can licence the identical stack{' '}
                  <strong>self-hosted</strong> on their own GCP project, Azure, AWS or bare metal —
                  data then never leaves infrastructure they control.
                </li>
              </ul>
            </section>

            <section id="gdpr" aria-labelledby="gdpr-h" className="scroll-mt-28">
              <h2 id="gdpr-h">GDPR posture</h2>
              <ul>
                <li>
                  <strong>Roles.</strong> For student and staff data processed in the desk
                  (tickets, comments, attachments, accounts), the <strong>institution is the
                  controller</strong> and CampusDesk is the <strong>processor</strong>, acting only
                  on documented instructions under the DPA. For data we collect on this website
                  (contact form, newsletter), CampusDesk is the controller — see the{' '}
                  <Link href="/legal/privacy">privacy notice</Link>.
                </li>
                <li>
                  <strong>Lawful bases (controller side, as instructed).</strong> Institutions
                  typically rely on Art. 6(1)(b) GDPR for queries arising from the
                  student/institution relationship (exams, fees, registration) and Art. 6(1)(f) for
                  service operation and security; grievance handling may additionally engage special
                  categories under Art. 9(2)(f)/(g) as provided by national education law. The
                  software does not force a basis — the DPA records the instruction.
                </li>
                <li>
                  <strong>Data subject rights.</strong> Admins can export a student&apos;s tickets,
                  comments and metadata as machine-readable JSON, deactivate accounts, and erase
                  personal content. Deletions in the product are <strong>soft</strong>{' '}
                  (<code>deletedAt</code>) to preserve the audit trail; the DPA defines the window
                  after which soft-deleted rows are purged from the database and backups.
                </li>
                <li>
                  <strong>Minimisation.</strong> The desk stores what a ticket needs: identity,
                  category, correspondence and attachments (capped at 10 MB per file). There is no
                  analytics profiling of students, no advertising technology, and ticket content is
                  never used to train models.
                </li>
                <li>
                  <strong>Transfers.</strong> The standard hosted plan stores ticket data in the
                  United States (us-west1); this is a third-country transfer under GDPR and is
                  covered by the European Commission&apos;s Standard Contractual Clauses (2021/914,{' '}
                  <strong>Module 2, controller-to-processor</strong>), together with the technical
                  measures described on this page: TLS in transit, encryption at rest, role-based
                  access, tenant isolation and the audit trail. Dedicated EU instances
                  (europe-west1) and self-hosted deployments involve no third-country transfer of
                  ticket data.
                </li>
                <li>
                  <strong>Breach notification.</strong> The DPA commits us to notify the controller
                  without undue delay and in any event within 48 hours of becoming aware of a
                  personal-data breach, with the content required by Art. 33(3) GDPR.
                </li>
              </ul>
            </section>

            <section id="encryption" aria-labelledby="encryption-h" className="scroll-mt-28">
              <h2 id="encryption-h">Encryption</h2>
              <ul>
                <li>
                  <strong>In transit.</strong> TLS 1.2+ everywhere: browser ↔ Caddy, Caddy ↔ Next.js,
                  Next.js/NestJS ↔ PostgreSQL (SSL-required connection strings) and all outbound SMTP.
                  Internal service-to-service traffic inside the Docker network never traverses the
                  public internet.
                </li>
                <li>
                  <strong>At rest.</strong> Database volumes, attachment storage and backups sit on
                  Google Cloud persistent disks and Cloud Storage buckets with Google-managed
                  encryption (AES-256). Self-hosted customers can substitute their own
                  customer-managed keys (CMEK) or full-disk encryption.
                </li>
                <li>
                  <strong>Credentials.</strong> Passwords are stored as salted one-way hashes —
                  never plaintext, never reversibly. Refresh tokens are stored only as hashes in the{' '}
                  <code>sessions</code> table, so a database read does not yield usable sessions.
                  JWT signing secrets are environment-injected and never appear in the client bundle.
                </li>
              </ul>
            </section>

            <section id="access" aria-labelledby="access-h" className="scroll-mt-28">
              <h2 id="access-h">Identity & access control</h2>
              <ul>
                <li>
                  <strong>Sessions.</strong> Short-lived JWT access tokens (<strong>15 minutes</strong>)
                  plus opaque rotating refresh tokens (<strong>30 days</strong>). Rotation is
                  enforced: using a refresh token invalidates its predecessor, which makes stolen
                  token replay detectable and self-limiting.
                </li>
                <li>
                  <strong>Role-based access.</strong> Four roles — STUDENT, STAFF, ADMIN,
                  SUPER_ADMIN — enforced in API guards, not in the UI. Students are hard-scoped to{' '}
                  <code>scope=mine</code> on the ticket list regardless of the query they send;
                  internal notes require STAFF or above; user/category/department administration
                  requires ADMIN.
                </li>
                <li>
                  <strong>Input handling.</strong> A global validation pipe whitelists DTO fields
                  and rejects unknown properties (<code>forbidNonWhitelisted</code>), so mass-assignment
                  of fields like <code>role</code> or <code>institutionId</code> fails at the edge.
                  Uploads are type- and size-checked (10 MB) and served from a separate path.
                </li>
                <li>
                  <strong>Operational access.</strong> Production VM access is key-based and limited
                  to named platform operators; every administrative session against the database is
                  logged at the infrastructure layer and reviewed after incidents.
                </li>
              </ul>
            </section>

            <section id="isolation" aria-labelledby="isolation-h" className="scroll-mt-28">
              <h2 id="isolation-h">Tenant isolation</h2>
              <ul>
                <li>
                  CampusDesk is multi-tenant on a shared database with a <strong>hard row-level
                  boundary</strong>: every tenant-owned row carries <code>institutionId</code>, and
                  the tenant ID is derived <strong>only from the verified JWT</strong> — never from a
                  request body, query parameter or header. This is an enforced architectural rule,
                  not a convention (CONTRACT §1).
                </li>
                <li>
                  A user can read or write only rows whose <code>institutionId</code> matches their
                  token. The sole cross-tenant role is SUPER_ADMIN (platform operator), which is
                  scoped to institution administration and cannot be granted inside a tenant.
                </li>
                <li>
                  Object references are Prisma cuids — non-sequential and unguessable — so even a
                  confused-deputy bug would have to defeat the tenant guard, not just an ID guess.
                </li>
                <li>
                  Institutions needing physical isolation take the self-hosted licence: an entire
                  stack per institution, with no shared component at all.
                </li>
              </ul>
            </section>

            <section id="audit" aria-labelledby="audit-h" className="scroll-mt-28">
              <h2 id="audit-h">Audit trail</h2>
              <ul>
                <li>
                  Every ticket state transition — creation, assignment, status change, priority
                  change, comment, rating, deletion and restore — writes a{' '}
                  <code>TicketEvent</code> row recording the actor, timestamp, previous and new
                  values. Events are append-only: the product exposes no update or delete path for
                  them.
                </li>
                <li>
                  The trail is visible on the ticket itself, so a registrar answering a grievance
                  appeal can show exactly who did what and when, including SLA extensions made by
                  admins.
                </li>
                <li>
                  Announcements and KB articles keep authorship and publish/archive timestamps;
                  notification delivery is logged per recipient.
                </li>
              </ul>
            </section>

            <section id="backup" aria-labelledby="backup-h" className="scroll-mt-28">
              <h2 id="backup-h">Backup & restore</h2>
              <ul>
                <li>
                  <strong>Database:</strong> automated nightly <code>pg_dump</code> to a
                  region-separate Cloud Storage bucket, retained 30 days, encrypted at rest with
                  Google-managed keys. For EU-resident deployments both compute and backups are
                  kept in EU regions.
                </li>
                <li>
                  <strong>Attachments:</strong> the upload directory (<code>/var/lib/campusdesk/uploads</code>)
                  is included in the same nightly job so a restore is complete, not partial.
                </li>
                <li>
                  <strong>Restore:</strong> point-in-time recovery to the last nightly snapshot is
                  a documented, rehearsed procedure — RPO 24 hours, RTO under 4 hours for a full VM
                  rebuild. Restore drills are run quarterly and the result recorded.
                </li>
                <li>
                  <strong>Exit:</strong> institutions can export their complete tenant (tickets,
                  comments, events, announcements, KB, users) as JSON/CSV at any time, including
                  after termination — the DPA fixes this as an obligation, not a favour.
                </li>
              </ul>
            </section>

            <section id="subprocessors" aria-labelledby="subprocessors-h" className="scroll-mt-28">
              <h2 id="subprocessors-h">Sub-processors</h2>
              <p>
                The list is deliberately short. Changes require 30 days&apos; advance notice to
                controllers under the DPA, with a right to object.
              </p>
              <div className={cn('overflow-x-auto')}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Sub-processor</th>
                      <th scope="col">Purpose</th>
                      <th scope="col">Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Google Cloud Platform (Google Ireland Ltd)</td>
                      <td>Compute, storage, database hosting and backups</td>
                      <td>Standard hosted plan: US — us-west1 (Oregon). EU-resident deployment on request: europe-west1 (St. Ghislain)</td>
                    </tr>
                    <tr>
                      <td>Let&apos;s Encrypt (via ISRG)</td>
                      <td>TLS certificates (domain validation only; no personal data)</td>
                      <td>US — no tenant data involved</td>
                    </tr>
                    <tr>
                      <td>Customer-provided SMTP relay (optional)</td>
                      <td>Outbound notification email, if the institution configures it</td>
                      <td>Chosen by the institution</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                We use <strong>no</strong> analytics providers, advertising networks, third-party
                chat widgets, font CDNs at runtime (fonts are self-hosted in the Next.js build) or
                AI processing sub-processors. This website sets no tracking cookies.
              </p>
            </section>

            <hr />

            <p className="text-sm text-muted">
              Questions, pen-test summaries, DPAs for signature or vulnerability reports:{' '}
              <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a> · general enquiries:{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Last reviewed {UPDATED_AT}.
            </p>
          </Prose>
        </div>
      </div>

      <CtaBand
        title="Send us your security questionnaire."
        body="We answer them directly — control by control, including the ones where the answer is “not yet”. That honesty is faster for your procurement than a brochure."
        primaryLabel="Request the trust pack"
        secondaryLabel="Read the DPA"
        secondaryHref="/legal/dpa"
      />
    </>
  );
}
