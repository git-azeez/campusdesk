import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/site/PageHeader';
import { Prose } from '@/components/site/Prose';
import { buildMetadata } from '@/components/site/seo';
import { SUPPORT_EMAIL, SECURITY_EMAIL, LEGAL_ENTITY, UPDATED_AT } from '@/content/site';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Privacy notice',
    description:
      'How CampusDesk handles personal data: what this website collects, the controller/processor split for platform data, GDPR lawful bases, retention periods, your rights and how to exercise them.',
    path: '/legal/privacy',
  }),
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        kicker="Legal"
        title="Privacy notice"
        lead={`How CampusDesk handles personal data on this website and in the platform. ${LEGAL_ENTITY} is the controller for the data described in section 2; for data inside an institution’s tenant, the institution is the controller and we are the processor (section 3). Last updated ${UPDATED_AT}.`}
      />
      <div className="cd-container py-12 lg:py-16">
        <Prose>
          <h2>1. The short version</h2>
          <ul>
            <li>This website sets <strong>no tracking cookies</strong> and runs <strong>no analytics, advertising or social-media scripts</strong>. Fonts are self-hosted; there are no third-party requests when you read these pages.</li>
            <li>The only personal data we collect here is what <strong>you type into the contact or newsletter forms</strong>.</li>
            <li>Student and staff data inside the product belongs to <strong>your institution</strong>; we process it only on their documented instructions under a GDPR Article 28 DPA.</li>
            <li>Hosting is on <strong>Google Cloud</strong>. The standard hosted plan stores data in the United States (us-west1, Oregon) — a third-country transfer under GDPR, made under Standard Contractual Clauses. EU-resident deployments (europe-west1, Belgium) and self-hosting are available. Details in section 5.</li>
          </ul>

          <h2>2. Data we collect as controller (this website)</h2>
          <h3>2.1 Contact form</h3>
          <ul>
            <li>
              <strong>What:</strong> name, work email address, institution, role (optional) and the
              message you send. A hidden anti-spam field (“website”) is checked but never stored.
            </li>
            <li>
              <strong>Why and lawful basis:</strong> to answer your enquiry and, where you ask, to
              arrange a demonstration — Art. 6(1)(b) GDPR (pre-contractual steps) — and for our
              legitimate interest in responding to business enquiries, Art. 6(1)(f).
            </li>
            <li>
              <strong>Retention:</strong> enquiries are kept as tickets in our own CampusDesk
              instance for <strong>24 months</strong> after the conversation ends, then deleted.
              Unsuccessful sales enquiries with no follow-up are deleted after 12 months.
            </li>
          </ul>
          <h3>2.2 Newsletter (“The Registrar’s Digest”)</h3>
          <ul>
            <li>
              <strong>What:</strong> your email address and your consent confirmation (timestamped).
            </li>
            <li>
              <strong>Lawful basis:</strong> consent, Art. 6(1)(a) GDPR. You can withdraw it at any
              time via the unsubscribe link in every issue or by emailing {SUPPORT_EMAIL}; withdrawal
              does not affect prior sends.
            </li>
            <li>
              <strong>Retention:</strong> until you unsubscribe; we then keep the address on a
              suppression list (basis: legitimate interest in not re-adding you) for 36 months.
            </li>
          </ul>
          <h3>2.3 Technical data</h3>
          <ul>
            <li>
              Our web server (Caddy) writes standard access logs — IP address, timestamp, requested
              path, user agent — for security and debugging. Legal basis: Art. 6(1)(f) (integrity
              and security of the service). Logs are retained for <strong>14 days</strong> and are
              not used for profiling. Rate-limit counters for the contact endpoint are held in
              memory for one hour and never written to disk.
            </li>
          </ul>

          <h2>3. Data we process for institutions (processor role)</h2>
          <p>
            When a university, college or school runs CampusDesk, the personal data in that tenant —
            student and staff names, institutional email addresses, student reference numbers,
            ticket content, comments, attachments, programme and year of study, and any sensitive
            details students choose to describe in a ticket (which may include health or grievance
            information) — is processed by us <strong>only on the institution’s documented
            instructions</strong>. The institution is the controller; it decides what is collected,
            why, and how long it is kept. Our commitments in that role — confidentiality, security,
            sub-processors, breach notification within 48 hours, assistance with data-subject
            requests, deletion and audit — are set out in the{' '}
            <Link href="/legal/dpa">Data Processing Agreement</Link>.
          </p>
          <p>
            If you are a <strong>student or staff member</strong> whose institution uses CampusDesk:
            exercise your rights (access, rectification, erasure, restriction) with your
            institution’s registry or data-protection officer in the first place — they can action
            them inside the product. We will not respond to direct requests about tenant data
            except on your institution’s instruction, as GDPR Art. 28(3)(e) requires.
          </p>

          <h2>4. Recipients and sub-processors</h2>
          <ul>
            <li>
              <strong>Google Cloud Platform (Google Ireland Ltd)</strong> — hosting, storage and
              backups. Standard hosted plan: us-west1 (Oregon, USA); EU-resident deployments on
              request: europe-west1 (Belgium), with compute and backups kept in EU regions.
            </li>
            <li>
              <strong>Let’s Encrypt / ISRG</strong> — TLS certificate issuance; sees only our domain
              name and server IP, no personal data of yours.
            </li>
            <li>
              Named members of the CampusDesk team, bound to confidentiality, for support and
              operations. We do not sell, rent or share personal data with anyone else, and there
              are no advertising or analytics recipients.
            </li>
          </ul>

          <h2>5. International transfers</h2>
          <p>
            The standard hosted plan stores form data, newsletter data, logs and tenant data in the
            United States, on Google Cloud us-west1 (Oregon). For data subjects in the EU this is a
            third-country transfer under Chapter V GDPR; it is made under the European
            Commission’s 2021 Standard Contractual Clauses (Module 2, controller-to-processor) and
            the technical measures published at <Link href="/security">/security</Link> — TLS in
            transit, encryption at rest, role-based access, tenant isolation and audit logging.
            Institutions that require EU residency can request a dedicated deployment in
            europe-west1 (St. Ghislain, Belgium), where compute and backups remain in EU regions,
            or licence the software self-hosted; in either case no third-country transfer occurs.
            Any transfer to a further third country would be announced 30 days in advance and
            covered by Standard Contractual Clauses plus a transfer impact assessment.
          </p>

          <h2>6. Your rights</h2>
          <p>Regarding data we hold as controller (sections 2–3 above where applicable), you have the right to:</p>
          <ul>
            <li><strong>access</strong> (Art. 15) — obtain a copy of what we hold;</li>
            <li><strong>rectification</strong> (Art. 16) — correct inaccurate data;</li>
            <li><strong>erasure</strong> (Art. 17) — have data deleted where no legal basis for retention remains;</li>
            <li><strong>restriction</strong> (Art. 18) and <strong>objection</strong> (Art. 21), including to legitimate-interest processing;</li>
            <li><strong>data portability</strong> (Art. 20) — receive your contact/newsletter data in a machine-readable format;</li>
            <li><strong>withdraw consent</strong> (Art. 7(3)) at any time, without affecting prior processing.</li>
          </ul>
          <p>
            Exercise any right by emailing <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>{' '}
            (marked “GDPR request”). We respond within one month. You may also complain to a
            supervisory authority — for us, the Dutch Autoriteit Persoonsgegevens — though we would
            ask you to contact us first.
          </p>

          <h2>7. Security</h2>
          <p>
            TLS 1.2+ in transit, encrypted storage at rest, hashed credentials, 15-minute access
            tokens with rotating hashed refresh tokens, server-enforced tenant isolation, immutable
            audit trails and daily backups retained 30 days. The full control set is published at{' '}
            <Link href="/security">/security</Link> — including the things we have <em>not</em> done
            (certifications), stated honestly.
          </p>

          <h2>8. Children</h2>
          <p>
            The Service is provided to institutions, not marketed to children. Where a school uses
            CampusDesk for students under 16, the school — as controller — is responsible for any
            consent or legal basis required under its member-state law; we process strictly on the
            school’s instructions and minimise collection to what a service desk requires.
          </p>

          <h2>9. Changes to this notice</h2>
          <p>
            Material changes are announced on this page with a new “last updated” date and, for
            newsletter subscribers affecting their data, by email before they take effect.
          </p>

          <h2>10. Contact</h2>
          <p>
            {LEGAL_ENTITY} · <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> (general) ·{' '}
            <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a> (data protection & security).
          </p>
        </Prose>
      </div>
    </>
  );
}
