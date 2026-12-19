/**
 * Plain-text body renderer for knowledge-base articles and announcements.
 *
 * Bodies are plain text with only two constructs (CONTRACT: KB `body`):
 *   - `#`/`##`/`###` headings
 *   - `-`/`*`/`1.` list items
 *
 * This parser produces a typed block tree that React renders as text nodes, so
 * every character is escaped by React itself. There is deliberately no
 * `dangerouslySetInnerHTML` anywhere in the portal — a student pasting
 * `<script>` into a ticket or an article can never execute it.
 */

export type RichBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'paragraph'; text: string };

const HEADING = /^(#{1,3})\s+(.*)$/;
const UNORDERED = /^[-*•]\s+(.*)$/;
const ORDERED = /^(\d+)[.)]\s+(.*)$/;

function asBlocks(lines: string[]): RichBlock[] {
  const blocks: RichBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list && list.items.length) blocks.push({ type: 'list', ordered: list.ordered, items: list.items });
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3,
        text: heading[2].trim(),
      });
      continue;
    }

    const unordered = UNORDERED.exec(line);
    if (unordered) {
      flushParagraph();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(unordered[1].trim());
      continue;
    }

    const ordered = ORDERED.exec(line);
    if (ordered) {
      flushParagraph();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[2].trim());
      continue;
    }

    // An indented continuation of the current list item.
    if (list && /^\s{2,}/.test(rawLine)) {
      const last = list.items.length - 1;
      list.items[last] = `${list.items[last]} ${line.trim()}`.trim();
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();
  return blocks;
}

export function parsePlainBody(body: string | null | undefined): RichBlock[] {
  if (!body) return [];
  return asBlocks(body.replace(/\r\n?/g, '\n').split('\n'));
}

/** Plain-text excerpt used on cards — collapses every construct to one line. */
export function plainExcerpt(body: string | null | undefined, max = 180): string {
  const text = parsePlainBody(body)
    .map((block) => (block.type === 'list' ? block.items.join(' · ') : block.text))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Reading time in minutes, floored at 1. */
export function readingTime(body: string | null | undefined): number {
  const words = (body ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
