import { serialiseLd } from './seo';

/**
 * Renders one or more schema.org JSON-LD blocks. Server component — the
 * payload is serialised at build/request time, no client JS.
 */
export function JsonLd({ data }: { data: object | object[] }) {
  const blocks = Array.isArray(data) ? data : [data];
  return (
    <>
      {blocks.map((block, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serialiseLd(block) }}
        />
      ))}
    </>
  );
}
