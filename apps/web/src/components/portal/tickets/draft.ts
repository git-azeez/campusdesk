/**
 * New-ticket draft autosave — pure serialisation + zod validation.
 *
 * The create form writes its in-progress state to localStorage so a refresh or
 * an accidental navigation never loses a half-written ticket. Everything here is
 * pure (no window, no React) so it is unit-testable; the form wires it to
 * `readLocalStorage`/`writeLocalStorage` from `@/lib/portal/hooks`.
 */
import { z } from 'zod';

export const DRAFT_STORAGE_KEY = 'campusdesk.ticket.draft.v1';

export const TITLE_MAX = 120;
export const TITLE_MIN = 8;
export const DESCRIPTION_MAX = 4000;
export const DESCRIPTION_MIN = 30;
export const MAX_TAGS = 8;

/** The subset of the form we persist. Deliberately string-typed and loose. */
export interface TicketDraft {
  title: string;
  description: string;
  categoryId: string;
  priority: string;
  departmentId: string;
  tags: string[];
  savedAt: string;
}

const draftSchema = z.object({
  title: z.string().catch(''),
  description: z.string().catch(''),
  categoryId: z.string().catch(''),
  priority: z.string().catch('MEDIUM'),
  departmentId: z.string().catch(''),
  tags: z.array(z.string()).catch([]),
  savedAt: z.string().catch(''),
});

/** Form-shaped input (no savedAt) the create form hands to `serialiseDraft`. */
export type TicketDraftInput = Omit<TicketDraft, 'savedAt'>;

/** True when a draft carries nothing worth restoring. */
export function isDraftEmpty(draft: TicketDraftInput): boolean {
  return (
    !draft.title.trim() &&
    !draft.description.trim() &&
    !draft.categoryId &&
    !draft.departmentId &&
    draft.tags.length === 0
  );
}

/** Serialises a draft, stamping `savedAt`. Returns `null` when empty. */
export function serialiseDraft(input: TicketDraftInput, now: Date = new Date()): string | null {
  if (isDraftEmpty(input)) return null;
  const draft: TicketDraft = { ...input, savedAt: now.toISOString() };
  try {
    return JSON.stringify(draft);
  } catch {
    return null;
  }
}

/**
 * Parses + coerces a stored draft. Never throws: corrupt JSON, a wrong shape or
 * a stale schema all yield `null`, so the form simply starts fresh.
 */
export function parseDraft(raw: string | null | undefined): TicketDraft | null {
  if (!raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object') return null;
  const parsed = draftSchema.safeParse(json);
  if (!parsed.success) return null;
  const draft = parsed.data;
  if (isDraftEmpty(draft)) return null;
  return draft;
}

/** Milliseconds a draft has been sitting, clamped at zero. */
export function draftAgeMs(savedAt: string, now: number = Date.now()): number {
  const then = new Date(savedAt).getTime();
  if (Number.isNaN(then)) return 0;
  return Math.max(0, now - then);
}
