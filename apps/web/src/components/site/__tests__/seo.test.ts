import { describe, it, expect } from 'vitest';
import {
  buildMetadata,
  organizationLd,
  softwareApplicationLd,
  faqPageLd,
  serialiseLd,
} from '@/components/site/seo';
import { HOME_FAQ, PRICING_FAQ } from '@/content/faq';
import { SITE_URL } from '@/content/site';
import { PLANS } from '@/content/pricing';

describe('buildMetadata', () => {
  it('builds a canonical URL for the home page without a trailing slash', () => {
    const md = buildMetadata({ title: 'T', description: 'D', path: '/' });
    expect(md.alternates?.canonical).toBe(SITE_URL);
  });

  it('builds canonical URLs for nested paths', () => {
    const md = buildMetadata({ title: 'T', description: 'D', path: '/legal/dpa' });
    expect(md.alternates?.canonical).toBe(`${SITE_URL}/legal/dpa`);
    expect(md.openGraph?.url).toBe(`${SITE_URL}/legal/dpa`);
  });

  it('produces unique title/description per page and OG/twitter cards', () => {
    const pages = [
      { title: 'A', description: 'a', path: '/' },
      { title: 'B', description: 'b', path: '/pricing' },
    ];
    const built = pages.map(buildMetadata);
    expect(built[0].title).not.toBe(built[1].title);
    for (const md of built) {
      expect(md.description).toBeTruthy();
      expect(md.openGraph?.title).toContain('CampusDesk');
      expect(md.twitter?.title).toBeTruthy();
    }
  });
});

describe('JSON-LD builders', () => {
  it('organization node has the required schema.org fields', () => {
    const org = organizationLd() as Record<string, unknown>;
    expect(org['@context']).toBe('https://schema.org');
    expect(org['@type']).toBe('Organization');
    expect(org.url).toBe(SITE_URL);
    expect(org['@id']).toBe(`${SITE_URL}/#organization`);
  });

  it('software application node carries one EUR offer per plan, annual-priced', () => {
    const app = softwareApplicationLd() as {
      '@type': string;
      offers: { '@type': string; priceCurrency: string; price: number }[];
    };
    expect(app['@type']).toBe('SoftwareApplication');
    expect(app.offers).toHaveLength(PLANS.length);
    for (const offer of app.offers) {
      expect(offer['@type']).toBe('Offer');
      expect(offer.priceCurrency).toBe('EUR');
      expect(offer.price).toBeGreaterThan(0);
    }
  });

  it('FAQ node mirrors the content items exactly', () => {
    for (const items of [HOME_FAQ, PRICING_FAQ]) {
      const faq = faqPageLd(items) as { '@type': string; mainEntity: unknown[] };
      expect(faq['@type']).toBe('FAQPage');
      expect(faq.mainEntity).toHaveLength(items.length);
      items.forEach((item, i) => {
        const entity = faq.mainEntity[i] as { name: string; acceptedAnswer: { text: string } };
        expect(entity.name).toBe(item.q);
        expect(entity.acceptedAnswer.text).toBe(item.a);
      });
    }
  });

  it('serialises to valid JSON', () => {
    const json = serialiseLd(faqPageLd(HOME_FAQ));
    expect(() => JSON.parse(json)).not.toThrow();
    expect(JSON.parse(json)['@type']).toBe('FAQPage');
  });

  it('FAQ content has unique ids and substantive answers', () => {
    const ids = [...HOME_FAQ, ...PRICING_FAQ].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of [...HOME_FAQ, ...PRICING_FAQ]) {
      expect(item.a.length).toBeGreaterThan(60);
      expect(item.q).toMatch(/\?$/);
    }
  });
});
