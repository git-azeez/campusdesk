import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/site/PageHeader';
import { Prose } from '@/components/site/Prose';
import { buildMetadata } from '@/components/site/seo';
import { SECURITY_EMAIL, SUPPORT_EMAIL, LEGAL_ENTITY, UPDATED_AT } from '@/content/site';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Data processing agreement (GDPR Article 28)',
    description:
      'The CampusDesk DPA: controller/processor split, subject matter and duration of processing, categories of data subjects and personal data, technical and organisational measures, sub-processors, breach notification and audit rights.',
    path: '/legal/dpa',
  }),
  robots: { index: true, follow: true },
};

export default function DpaPage() {
  return (
    <>
      <PageHeader
        kicker="Legal"
        title="Data processing agreement"
        lead={`GDPR Article 28 data processing agreement between the Institution (controller) and ${LEGAL_ENTITY} (processor). This published version is incorporated by reference into every subscription and may be countersigned as-is. Last updated ${UPDATED_AT}.`}
      />
      <div className="cd-container py-12 lg:py-16">
        <Prose>
          <h2>1. Parties and roles</h2>
          <p>
            The <strong>Institution</strong> (the customer named in the subscription or order form)
            is the <strong>controller</strong> of personal data processed in its CampusDesk tenant.
            <strong> CampusDesk</strong> is the <strong>processor</strong>, processing that data
            solely to provide the Service under the terms of service and this agreement. This
            agreement satisfies Art. 28(3) GDPR and takes precedence over the general terms where
            they conflict on data protection.
          </p>

          <h2>2. Subject matter, duration, nature and purpose</h2>
          <ul>
            <li>
              <strong>Subject matter:</strong> operation of a hosted (or licensed self-hosted)
              student service desk — ticket handling, announcements, knowledge base, notifications
              and reporting — for the Institution’s students and staff.
            </li>
            <li>
              <strong>Duration:</strong> the subscription term, plus the 90-day read-only/export
              window and the 30-day erasure window defined in the terms of service.
            </li>
            <li>
              <strong>Nature and purpose:</strong> storage, organisation, display to authorised
              Users, transmission of notifications, backup, and deletion/erasure — all exclusively
              to operate the desk for the Institution’s own students and staff.
            </li>
          </ul>

          <h3>2.1 Categories of data subjects</h3>
          <ul>
            <li>Students of the Institution (including applicants, where admissions tickets are used);</li>
            <li>Staff members of the Institution (academic, administrative, IT, accommodation, finance);</li>
            <li>Institution administrators.</li>
          </ul>

          <h3>2.2 Categories of personal data</h3>
          <ul>
            <li>
              Identity and contact: name, institutional email address, student/staff reference
              number, optional phone number and profile photo;
            </li>
            <li>
              Academic context: programme, year of study, department, and academic detail students
              or staff include in tickets (module codes, exam numbers, grades under dispute, fee
              amounts, accommodation blocks);
            </li>
            <li>
              Service data: ticket content and comments, attachments (up to 10 MB each), ratings,
              audit events (actor, timestamp, before/after values), notification delivery state,
              and login/session metadata (token issuance and rotation timestamps).
            </li>
          </ul>

          <h3>2.3 Special categories (Art. 9)</h3>
          <p>
            The processor does not request special-category data. However, free-text tickets —
            notably in the Grievance, Examinations (access arrangements) and Hostel (welfare)
            categories — may contain data revealing health, disability, or other Art. 9 information
            volunteered by data subjects. Where the Institution instructs processing of such
            content, it warrants that an Art. 9(2) condition applies under its member-state law.
            The processor supports minimisation through restricted-visibility categories,
            staff-only internal notes, and the erasure workflows in section 6.
          </p>

          <h2>3. Processor obligations</h2>
          <ul>
            <li>
              <strong>Documented instructions (Art. 29, 32(4)).</strong> Personal data is processed
              only on the Institution’s documented instructions — these terms, the subscription, and
              written instructions from authorised administrators — unless Union or member-state law
              requires otherwise, in which case the processor informs the Institution before
              processing unless legally prohibited. The processor will promptly notify the
              Institution if it considers an instruction to infringe the GDPR.
            </li>
            <li>
              <strong>Confidentiality (Art. 28(3)(b)).</strong> All persons authorised to process
              the data are committed to confidentiality by contract and access it only on a
              need-to-engage basis for support and operations.
            </li>
            <li>
              <strong>Security (Art. 32).</strong> The technical and organisational measures in
              Annex I are maintained and may be strengthened over time, never weakened below this
              agreement’s standard.
            </li>
            <li>
              <strong>Assistance (Art. 28(3)(e)–(f)).</strong> Taking into account the nature of
              processing, the processor assists the Institution by appropriate technical and
              organisational measures: in-product tooling for access, export, rectification,
              erasure, restriction and notification of data subjects (Arts. 12–22), and for the
              Institution’s Art. 32–36 obligations (security, breach notification, DPIAs, prior
              consultation). Export covers the full tenant in JSON/CSV. Assistance beyond standard
              tooling is provided at cost agreed in advance.
            </li>
            <li>
              <strong>Deletion or return (Art. 28(3)(g)).</strong> At the Institution’s choice, on
              end of services the processor deletes or returns all personal data. Standard sequence:
              90-day read-only/export window, then erasure of live data within 30 days, then
              expiry of backups on their 30-day cycle, with written confirmation of erasure.
              Soft-deleted records (<code>deletedAt</code>) inside an active term are retained for
              the audit trail and purge on the same schedule.
            </li>
            <li>
              <strong>Demonstration and audit (Art. 28(3)(h)).</strong> The processor makes
              available the information necessary to demonstrate compliance, including this
              agreement, Annex I, the sub-processor list and — on reasonable request — a completed
              security questionnaire. On-site audits are possible by arrangement, no more than once
              per 12 months (plus for-cause audits after a confirmed incident affecting the
              Institution), at the Institution’s cost, with 30 days’ notice and without access to
              other tenants’ data.
            </li>
          </ul>

          <h2>4. Sub-processing</h2>
          <ul>
            <li>
              The Institution grants general written authorisation to engage the sub-processors
              listed in Annex II for the purposes stated there (Art. 28(2) GDPR).
            </li>
            <li>
              The processor gives <strong>30 days’ advance notice</strong> of any new or replaced
              sub-processor (via the administrative email of record and this page). The Institution
              may object on reasonable data-protection grounds; if the parties cannot resolve the
              objection, the Institution may terminate the affected subscription with a pro-rata
              refund and full export.
            </li>
            <li>
              A data-processing contract meeting Art. 28(4) is in place with every sub-processor,
              and the processor remains fully liable for their performance.
            </li>
          </ul>

          <h2>5. Personal data breaches</h2>
          <ul>
            <li>
              The processor notifies the Institution <strong>without undue delay and in any event
              within 48 hours</strong> of becoming aware of a personal data breach affecting the
              Institution’s tenant, by email to the administrative contact with the subject prefix
              “PDPA-BREACH”.
            </li>
            <li>
              The notification provides, as far as available: the nature of the breach, categories
              and approximate numbers of data subjects and records, likely consequences, measures
              taken or proposed, and a contact point — sufficient for the Institution’s Art. 33(3)
              notification. Updates follow as the investigation develops.
            </li>
            <li>
              The processor documents all breaches internally (Art. 33(5)), remediates without
              undue delay, and cooperates with supervisory-authority inquiries as instructed by the
              Institution. Nothing in this section transfers the Institution’s controller
              notification duties to the processor.
            </li>
          </ul>

          <h2>6. Data subject requests</h2>
          <p>
            The Institution answers data subject requests using in-product tooling: per-user export
            (access/portability), field correction (rectification), account deactivation and
            content erasure (erasure/restriction), all recorded in the audit trail. The processor
            forwards any request it receives directly to the Institution without substantive
            reply, within 3 business days, as Art. 28(3)(e) requires.
          </p>

          <h2>7. International transfers</h2>
          <p>
            On the standard hosted plan, processing occurs in the United States — Google Cloud
            us-west1 (Oregon), per Annex II — and constitutes a third-country transfer within the
            meaning of Chapter V GDPR. For such transfers the parties execute the European
            Commission’s Standard Contractual Clauses (2021/914), <strong>Module Two (controller to
            processor)</strong>, incorporated into this agreement by reference and completed for
            the Institution as exporter and the processor as importer, together with the
            supplementary technical and organisational measures in Annex I. Where the Institution
            instructs a dedicated EU-resident deployment (europe-west1, St. Ghislain, Belgium) or a
            self-hosted licence, tenant personal data is processed and backed up within the EU and
            no third-country transfer occurs. The processor will not transfer tenant personal data
            to any further third country without the Institution’s prior written authorisation; any
            such authorised transfer will be covered by the SCCs and a transfer impact assessment.
          </p>

          <h2>8. Liability and precedence</h2>
          <ul>
            <li>
              Liability under this agreement is governed by the terms of service, except where
              mandatory data-protection law provides otherwise; Art. 82 GDPR rights of data
              subjects are unaffected.
            </li>
            <li>
              Order of precedence for data-protection matters: (1) this DPA and its Annexes, (2) the
              SCCs where activated, (3) the terms of service.
            </li>
            <li>
              If the Institution requires its own DPA template, we will review it — many are
              acceptable as-is; where ours is stricter on erasure timing or audit-trail detail we
              will say so rather than silently diverge.
            </li>
          </ul>

          <h2>Annex I — Technical and organisational measures (Art. 32)</h2>
          <ul>
            <li>
              <strong>Confidentiality:</strong> TLS 1.2+ for all transport (edge-terminated by Caddy
              with HSTS; SSL-required database connections); encryption at rest via
              Google-managed keys (AES-256) on all persistent disks, buckets and backups; salted
              one-way password hashing; refresh tokens stored only as hashes; role-based access
              (STUDENT/STAFF/ADMIN/SUPER_ADMIN) enforced in server-side guards; tenant ID derived
              exclusively from the verified JWT, never from request payloads; least-privilege,
              key-based operator access with logging; confidentiality undertakings for all personnel.
            </li>
            <li>
              <strong>Integrity:</strong> append-only ticket event log for every state transition;
              global input validation with field whitelisting and rejection of unknown properties;
              soft deletes with restore for user-facing destructive actions; object references as
              non-sequential cuids.
            </li>
            <li>
              <strong>Availability and resilience:</strong> nightly <code>pg_dump</code> plus
              attachment backup to a region-separate bucket, 30-day retention; documented restore
              procedure (RPO 24h, RTO &lt; 4h) rehearsed quarterly; public health endpoint and
              status page; rate limiting on public write endpoints; upload size caps.
            </li>
            <li>
              <strong>Isolation:</strong> hard row-level tenant boundary on every tenant-owned
              table, with the boundary key taken from the authenticated session; no cross-tenant
              query path exists for tenant roles; self-hosted licence available where physical
              isolation is required.
            </li>
            <li>
              <strong>Process:</strong> dependency patching cadence, incident response with 48-hour
              controller notification, security contact at{' '}
              <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a> for coordinated disclosure,
              and 30-day sub-processor change notice.
            </li>
          </ul>

          <h2>Annex II — Authorised sub-processors</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Sub-processor</th>
                <th scope="col">Processing</th>
                <th scope="col">Location</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Google Cloud Platform (Google Ireland Ltd)</td>
                <td>Hosting, compute, storage, database and backups</td>
                <td>Standard hosted plan: US — us-west1 (Oregon). EU-resident deployment on request: europe-west1 (St. Ghislain, BE)</td>
              </tr>
              <tr>
                <td>Let’s Encrypt (ISRG)</td>
                <td>TLS certificate issuance (no personal data of data subjects)</td>
                <td>US — domain validation only</td>
              </tr>
              <tr>
                <td>Institution-provided SMTP relay (optional)</td>
                <td>Delivery of notification emails, where the Institution configures its own relay</td>
                <td>Chosen by the Institution</td>
              </tr>
            </tbody>
          </table>
          <p>
            No analytics, advertising, AI-training or support-desk sub-processors are used. Changes
            are announced per section 4 and published at{' '}
            <Link href="/security">/security#subprocessors</Link>.
          </p>

          <hr />
          <p className="text-sm text-muted">
            To countersign this DPA or request our security questionnaire, write to{' '}
            <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a> (copy{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>). We return a signed PDF, and
            your procurement file is complete.
          </p>
        </Prose>
      </div>
    </>
  );
}
