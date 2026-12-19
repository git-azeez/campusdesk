'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { FaqItem } from '@/content/faq';

/**
 * Accessible FAQ accordion. Each question is a button with aria-expanded and
 * aria-controls pointing at its answer region; answers are real DOM (not
 * hidden by display:none while closed) so in-page search and screen readers
 * behave. Multiple answers may be open at once.
 */
/** Pure accordion state transition — exported for unit tests. */
export function toggleId(open: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(open);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function Faq({ items, title, intro }: { items: FaqItem[]; title?: string; intro?: string }) {
  const [open, setOpen] = React.useState<Set<string>>(() => new Set([items[0]?.id]));

  function toggle(id: string) {
    setOpen((prev) => toggleId(prev, id));
  }

  return (
    <div className="mx-auto max-w-3xl">
      {title && (
        <div className="text-center">
          <p className="cd-kicker">FAQ</p>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">
            {title}
          </h2>
          {intro && <p className="cd-lead mt-4">{intro}</p>}
        </div>
      )}
      <div className={cn('divide-y divide-line border-y border-line', title && 'mt-10')}>
        {items.map((item) => {
          const expanded = open.has(item.id);
          const buttonId = `${item.id}-button`;
          const regionId = `${item.id}-region`;
          return (
            <div key={item.id}>
              <h3>
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={expanded}
                  aria-controls={regionId}
                  onClick={() => toggle(item.id)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:text-brand-700"
                >
                  <span className="text-sm font-semibold text-ink sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={cn(
                      'size-4.5 shrink-0 text-brand-500 transition-transform duration-200',
                      expanded && 'rotate-180',
                    )}
                    aria-hidden
                  />
                </button>
              </h3>
              <div
                id={regionId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!expanded}
                className="pb-5"
              >
                <p className="max-w-2xl text-sm leading-relaxed text-muted">{item.a}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
