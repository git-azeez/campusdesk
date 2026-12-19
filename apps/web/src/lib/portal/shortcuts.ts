'use client';

/**
 * Global keyboard shortcuts.
 *
 * Rules:
 *  - never fire while the user is typing in a field (input, textarea, select or
 *    anything contenteditable)
 *  - never fire while a dialog/drawer is open — those own the keyboard
 *  - never fire with Ctrl/Cmd/Alt held, so browser and screen-reader chords win
 */
import * as React from 'react';

export interface ShortcutDefinition {
  keys: string[];
  label: string;
}

export const SHORTCUTS: ShortcutDefinition[] = [
  { keys: ['/'], label: 'Focus global search' },
  { keys: ['n'], label: 'Raise a new ticket' },
  { keys: ['g', 'then d'], label: 'Go to dashboard' },
  { keys: ['g', 'then t'], label: 'Go to tickets' },
  { keys: ['g', 'then a'], label: 'Go to announcements' },
  { keys: ['g', 'then k'], label: 'Go to knowledge base' },
  { keys: ['?'], label: 'Show this list' },
  { keys: ['Esc'], label: 'Close drawer, modal or menu' },
];

export type HotkeyHandler = (event: KeyboardEvent) => void;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
}

function dialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

/** Normalises a key event into the character we match on. */
export function normaliseKey(event: KeyboardEvent): string | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === '?' || event.key === '/') return event.key;
  if (event.key.length === 1) return event.key.toLowerCase();
  return null;
}

export interface UseHotkeysOptions {
  enabled?: boolean;
  /** Sequence keys, e.g. `{ g: { d: handler, t: handler } }`. */
  sequences?: Record<string, Record<string, HotkeyHandler>>;
}

export function useHotkeys(handlers: Record<string, HotkeyHandler>, options: UseHotkeysOptions = {}): void {
  const { enabled = true, sequences } = options;
  const handlersRef = React.useRef(handlers);
  const sequencesRef = React.useRef(sequences);
  handlersRef.current = handlers;
  sequencesRef.current = sequences;

  React.useEffect(() => {
    if (!enabled) return;
    let pendingSequence: string | null = null;
    let sequenceTimer: ReturnType<typeof setTimeout> | null = null;

    const clearPending = () => {
      pendingSequence = null;
      if (sequenceTimer) clearTimeout(sequenceTimer);
      sequenceTimer = null;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (isEditableTarget(event.target)) return;

      const key = normaliseKey(event);
      if (!key) return;

      // An open overlay owns Escape and should not be hijacked by page shortcuts.
      if (dialogOpen() && key !== '?') return;

      const localSequences = sequencesRef.current;
      if (pendingSequence && localSequences) {
        const next = localSequences[pendingSequence]?.[key];
        clearPending();
        if (next) {
          event.preventDefault();
          next(event);
          return;
        }
      }

      const direct = handlersRef.current[key];
      if (direct) {
        event.preventDefault();
        direct(event);
        return;
      }

      if (localSequences?.[key]) {
        event.preventDefault();
        pendingSequence = key;
        sequenceTimer = setTimeout(clearPending, 1200);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearPending();
    };
  }, [enabled]);
}
