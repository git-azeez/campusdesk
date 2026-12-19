/**
 * Client-side validation and quality hints for the new-ticket form.
 *
 * The schema mirrors CONTRACT §3 `POST /tickets`. Quality hints encode the
 * lesson from `EXAMPLES['new-ticket']`: a ticket with a module code, an exact
 * date, expected-vs-actual and an attachment gets resolved in hours, not days.
 * Pure, so it is unit-testable.
 */
import { z } from 'zod';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, MAX_TAGS, TITLE_MAX, TITLE_MIN } from './draft';
import type { FieldErrors } from '@/lib/api/errors';

export const newTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(TITLE_MIN, `Give the desk something to work with — at least ${TITLE_MIN} characters.`)
    .max(TITLE_MAX, `Keep the title under ${TITLE_MAX} characters so it fits in the queue.`),
  description: z
    .string()
    .trim()
    .min(DESCRIPTION_MIN, `Add a little more detail — at least ${DESCRIPTION_MIN} characters.`)
    .max(DESCRIPTION_MAX, `That is longer than the ${DESCRIPTION_MAX}-character limit.`),
  categoryId: z.string().min(1, 'Choose the category that fits best.'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  departmentId: z.string().optional(),
  tags: z.array(z.string().trim().min(1)).max(MAX_TAGS, `At most ${MAX_TAGS} tags.`),
});

export type NewTicketValues = z.infer<typeof newTicketSchema>;

/** Collapses zod issues into `{ field: first message }` for the Field components. */
export function issuesToFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export interface QualityCheck {
  id: string;
  label: string;
  passed: boolean;
}

const REF_CODE = /\b[A-Za-z]{2,5}[- ]?\d{3,4}\b/;
const DATE_HINT =
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}\b/i;
const EXPECTATION = /\bexpect(?:ed)?\b|\bshould(?:\shave)?\b|\binstead\b|\bbut\b|\bactual(?:ly)?\b/i;

/** The live checklist shown beside the description field. */
export function qualityChecks(title: string, description: string, hasAttachment: boolean): QualityCheck[] {
  const combined = `${title} ${description}`;
  return [
    {
      id: 'reference',
      label: 'Names a specific module, course or reference number',
      passed: REF_CODE.test(combined),
    },
    {
      id: 'date',
      label: 'Includes an exact date (exam sitting, deadline, release day)',
      passed: DATE_HINT.test(combined),
    },
    {
      id: 'expectation',
      label: 'Says what you expected versus what actually happened',
      passed: EXPECTATION.test(combined),
    },
    {
      id: 'length',
      label: `At least ${DESCRIPTION_MIN} characters of detail`,
      passed: description.trim().length >= DESCRIPTION_MIN,
    },
    {
      id: 'attachment',
      label: 'Screenshot or document attached as evidence',
      passed: hasAttachment,
    },
  ];
}

/** Splits a free-text tag entry on commas/semicolons into clean tag strings. */
export function parseTagInput(raw: string, existing: string[] = []): string[] {
  const parts = raw
    .split(/[,;]/)
    .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(Boolean);
  const next = [...existing];
  for (const tag of parts) {
    if (next.length >= MAX_TAGS) break;
    if (!next.includes(tag)) next.push(tag);
  }
  return next;
}
