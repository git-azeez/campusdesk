import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/site/PageHeader';
import { Prose } from '@/components/site/Prose';
import { buildMetadata } from '@/components/site/seo';
import { SUPPORT_EMAIL, LEGAL_ENTITY, UPDATED_AT } from '@/content/site';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Terms of service',
    description:
      'The CampusDesk terms of service: service description, accounts, fees in EUR, acceptable use, term and termination, liability, and governing law — written to be read.',
    path: '/legal/terms',
  }),
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <>
      <PageHeader
        kicker="Legal"
        title="Terms of service"
        lead={`Agreement between ${LEGAL_ENTITY} (“CampusDesk”, “we”) and the institution or individual accepting these terms (“Customer”, “you”). Last updated ${UPDATED_AT}.`}
      />
      <div className="cd-container py-12 lg:py-16">
        <Prose>
          <h2>1. Scope and definitions</h2>
          <p>
            These terms govern access to and use of the CampusDesk hosted student service desk
            (the “Service”) and this website. “Institution” means the educational organisation
            registered as a tenant; “Users” means students, staff and administrators of that
            Institution who access the Service; “Ticket Data” means all content submitted to the
            Service by or about Users, including tickets, comments, attachments, announcements and
            knowledge-base articles.
          </p>
          <p>
            Where these terms conflict with a signed order form, quotation or the Data Processing
            Agreement (DPA), the signed document prevails. The DPA at{' '}
            <Link href="/legal/dpa">/legal/dpa</Link> forms part of every subscription.
          </p>

          <h2>2. The Service</h2>
          <ul>
            <li>
              CampusDesk provides a multi-tenant ticketing, announcement, knowledge-base and
              reporting platform for student services, as described at{' '}
              <Link href="/features">/features</Link> and on the applicable pricing tier at{' '}
              <Link href="/pricing">/pricing</Link>.
            </li>
            <li>
              The Service is provided on a subscription basis per Institution. All plans include
              unlimited staff and student accounts; tiering is by enrolled-student headcount as
              defined on the pricing page.
            </li>
            <li>
              We may modify the Service to maintain, secure or improve it, provided the core
              functionality described at the time of purchase is not materially reduced during a
              paid term.
            </li>
          </ul>

          <h2>3. Accounts and responsibility</h2>
          <ul>
            <li>
              The first administrator of an Institution is created at signup and is responsible for
              all accounts within that tenant, for the accuracy of imported student and staff data,
              and for ensuring Users are informed of the Institution’s processing of their data.
            </li>
            <li>
              You must keep credentials confidential, promptly deactivate leavers, and notify us at{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> of any suspected compromise.
              Access tokens are short-lived (15 minutes) and refresh tokens rotate; sharing
              credentials between named staff accounts is prohibited.
            </li>
            <li>
              You warrant that you are authorised to contract for the Institution and that the
              Institution — not CampusDesk — determines the purposes of processing Ticket Data and
              acts as data controller for it.
            </li>
          </ul>

          <h2>4. Trial</h2>
          <p>
            Signup creates a working tenant immediately without payment details. Trial tenants may
            be limited in student headcount and are provided “as is” without an uptime commitment.
            Trial data is deleted 90 days after the tenant becomes inactive unless a paid plan is
            taken; export remains available throughout.
          </p>

          <h2>5. Fees, invoicing and VAT</h2>
          <ul>
            <li>
              Fees are as stated on the pricing page in EUR, exclusive of VAT and any applicable
              taxes. Annual plans are invoiced once per year for ten months (two months free);
              monthly plans are invoiced in advance each month.
            </li>
            <li>
              Invoices are payable within 30 days. EU institutions supplying a valid VAT number are
              invoiced under the reverse-charge mechanism where applicable.
            </li>
            <li>
              If enrolled headcount crosses a tier boundary, the higher tier applies from the next
              invoicing period; we pro-rate and never back-bill for earlier periods.
            </li>
            <li>
              For amounts more than 30 days overdue we may suspend access after written notice and
              a further 14-day cure period. Suspension does not delete data; the export and erasure
              provisions of the DPA continue to apply.
            </li>
          </ul>

          <h2>6. Acceptable use</h2>
          <p>You agree not to:</p>
          <ul>
            <li>use the Service unlawfully, or process Ticket Data without a lawful basis under the GDPR;</li>
            <li>
              upload content that infringes third-party rights, or knowingly upload malicious code;
            </li>
            <li>
              attempt to access another tenant’s data, probe or penetration-test the Service
              without our prior written consent (coordinated testing requests are welcome at{' '}
              <a href="mailto:security@campusdesk.eu">security@campusdesk.eu</a>);
            </li>
            <li>resell or sublicense the Service, or remove branding in the hosted offering;</li>
            <li>exceed reasonable rate limits or use the Service to send unsolicited bulk email.</li>
          </ul>

          <h2>7. Term and termination</h2>
          <ul>
            <li>
              Subscriptions run for the purchased period (monthly or 12 months) and renew unless
              cancelled at least 30 days before the end of the current period. Cancellation is by
              written notice from an administrator or by email to {SUPPORT_EMAIL}.
            </li>
            <li>
              Either party may terminate for material breach not cured within 30 days of written
              notice. We may terminate immediately where continued provision would violate
              applicable law.
            </li>
            <li>
              On termination or expiry: read-only access remains available for 90 days; export of
              all Ticket Data in JSON/CSV remains available throughout that period; and on written
              request (or automatically at day 90) we erase the tenant, including from backups as
              they cycle, within 30 days and confirm erasure in writing, as set out in the DPA.
            </li>
          </ul>

          <h2>8. Support and availability</h2>
          <ul>
            <li>
              Support response targets are per plan (Essential: 3 business days; Institution: 1
              business day; Multi-campus Group: 4 business hours for severity-1 issues). These are
              support-response targets, not ticket-SLA features of your students’ queries.
            </li>
            <li>
              The Multi-campus Group plan carries a 99.5% monthly uptime target for the hosted
              Service, excluding announced maintenance (notified at least 72 hours ahead). The
              remedy for a missed month is a service credit of 10% of the monthly fee per 0.5
              percentage point below target, capped at 30%.
            </li>
            <li>
              Platform health is published at <Link href="/status">/status</Link>.
            </li>
          </ul>

          <h2>9. Intellectual property</h2>
          <ul>
            <li>
              As between the parties, you own all Ticket Data and Institution branding; we claim no
              rights in them beyond processing required to provide the Service. You grant us the
              limited licence necessary to host, back up and display Ticket Data to authorised
              Users.
            </li>
            <li>
              CampusDesk and its software, design and documentation remain ours. Self-hosted
              licences convey a non-exclusive, non-transferable right to operate one production
              environment (plus one non-production environment) for the licence term.
            </li>
            <li>
              Ticket content is never used to train machine-learning models, and no Ticket Data is
              aggregated into marketing material in identifiable form.
            </li>
          </ul>

          <h2>10. Warranties and disclaimer</h2>
          <p>
            We warrant that the Service will perform materially as described, that we will process
            Ticket Data only under the DPA, and that we hold the rights we license. Except as
            expressly stated, the Service is provided without further warranty, and features marked
            “beta” are excluded from support targets. We do not currently hold ISO 27001 or SOC 2
            certification; the implemented control set is described at{' '}
            <Link href="/security">/security</Link>.
          </p>

          <h2>11. Limitation of liability</h2>
          <ul>
            <li>
              Neither party excludes liability for death or personal injury caused by negligence,
              for fraud, or for any liability that cannot be limited under applicable law.
            </li>
            <li>
              Subject to that, each party’s aggregate liability arising out of or in connection with
              these terms is limited to the greater of (a) the fees paid or payable by you in the 12
              months preceding the event, and (b) €10,000. Neither party is liable for indirect or
              consequential loss, lost savings or reputational damage.
            </li>
            <li>
              These limits do not apply to your payment obligations, to breaches of intellectual
              property, or to either party’s obligations under the DPA and applicable data
              protection law, where statutory rules govern.
            </li>
          </ul>

          <h2>12. Force majeure</h2>
          <p>
            Neither party is liable for failure to perform (other than payment obligations) caused
            by events beyond reasonable control, provided prompt notice is given and mitigation is
            attempted. Extended force majeure beyond 60 days entitles either party to terminate
            without penalty, with a pro-rata refund of prepaid fees.
          </p>

          <h2>13. Changes to these terms</h2>
          <p>
            We may update these terms to reflect changes in the Service or the law. Material changes
            to a paid subscription take effect only on renewal, or earlier with 30 days’ notice and
            a right to terminate with a pro-rata refund. The current version is always at this URL
            with its “last updated” date.
          </p>

          <h2>14. Governing law and jurisdiction</h2>
          <p>
            These terms are governed by the laws of the Netherlands, excluding its conflict-of-law
            rules. The UN Convention on Contracts for the International Sale of Goods does not
            apply. Disputes are submitted to the competent court in Amsterdam, Netherlands, save
            where mandatory consumer or public-sector procurement law of your member state grants
            you a different forum.
          </p>

          <h2>15. Contact</h2>
          <p>
            {LEGAL_ENTITY}. Notices under these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            Security and data protection: <a href="mailto:security@campusdesk.eu">security@campusdesk.eu</a>.
          </p>
        </Prose>
      </div>
    </>
  );
}
