'use client';

import * as React from 'react';
import { parsePlainBody, type RichBlock } from '@/lib/portal/plainBody';
import { cn } from '@/lib/cn';

/**
 * Renders a plain-text body (`##` headings, `-`/`1.` lists, paragraphs).
 *
 * React escapes every string it renders, so this is safe by construction — no
 * `dangerouslySetInnerHTML`, no HTML parsing, no sanitiser to keep updated. A
 * student who pastes `<script src=…>` into a KB article sees the literal text.
 */
export function PlainBody({
  body,
  blocks,
  className,
  size = 'md',
}: {
  body?: string | null;
  blocks?: RichBlock[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  const parsed = React.useMemo(() => blocks ?? parsePlainBody(body), [blocks, body]);

  if (!parsed.length) {
    return <p className={cn('text-sm italic text-muted-soft', className)}>Nothing written yet.</p>;
  }

  return (
    <div className={cn('space-y-3 text-ink-soft', size === 'sm' ? 'text-sm' : 'text-[0.95rem]', className)}>
      {parsed.map((block, index) => {
        if (block.type === 'heading') {
          const Tag = (block.level === 1 ? 'h3' : block.level === 2 ? 'h4' : 'h5') as 'h3' | 'h4' | 'h5';
          return (
            <Tag
              key={index}
              className={cn(
                'font-semibold tracking-tight text-ink',
                block.level === 1 ? 'text-lg' : block.level === 2 ? 'text-base' : 'text-sm',
                index > 0 && 'mt-5',
              )}
            >
              {block.text}
            </Tag>
          );
        }
        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={index}
              className={cn(
                'space-y-1.5 pl-5 leading-relaxed',
                block.ordered ? 'list-decimal marker:text-brand-400' : 'list-disc marker:text-brand-300',
              )}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap leading-relaxed">
            {block.text}
          </p>
        );
      })}
    </div>
  );
}
