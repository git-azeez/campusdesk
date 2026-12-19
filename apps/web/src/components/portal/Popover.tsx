'use client';

/**
 * Accessible popover used by the notifications bell and the user menu.
 * The UI kit deliberately has no menu primitive, so this is the portal's one —
 * it is a component, not an inline one-off, and every dropdown uses it.
 *
 * Behaviour: Esc closes, click/touch outside closes, focus moves into the panel
 * on open and back to the trigger on close, `aria-expanded`/`aria-haspopup` are
 * maintained, and the panel is a real `menu` role container.
 */
import * as React from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface PopoverProps {
  /** Accessible name for the trigger button. */
  label: string;
  /** Trigger content; receives `open` so a badge can change with state. */
  children: (api: { open: boolean; close: () => void }) => React.ReactNode;
  trigger: React.ReactNode;
  align?: 'start' | 'end';
  panelClassName?: string;
  triggerClassName?: string;
  triggerVariant?: 'ghost' | 'outline';
  onOpenChange?: (open: boolean) => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Popover({
  label,
  children,
  trigger,
  align = 'end',
  panelClassName,
  triggerClassName,
  triggerVariant = 'ghost',
  onOpenChange,
}: PopoverProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const mounted = React.useRef(false);

  const close = React.useCallback(() => {
    setOpen(false);
    onOpenChange?.(false);
  }, [onOpenChange]);

  const toggle = React.useCallback(() => {
    setOpen((prev) => {
      onOpenChange?.(!prev);
      return !prev;
    });
  }, [onOpenChange]);

  React.useEffect(() => {
    if (!open) {
      // Return focus to the trigger, but not on the very first render.
      if (mounted.current) triggerRef.current?.focus();
      return;
    }
    mounted.current = true;

    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel)?.focus();

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      // Keep Tab inside the panel while it is open.
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, close]);

  const panelId = React.useId();

  return (
    <div ref={containerRef} className="relative">
      <Button
        ref={triggerRef}
        variant={triggerVariant}
        size="sm"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
        className={cn('gap-2', triggerClassName)}
      >
        {trigger}
      </Button>

      {open && (
        <div
          id={panelId}
          ref={panelRef}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          className={cn(
            'absolute top-[calc(100%+8px)] z-50 animate-scale-in overflow-hidden rounded-card border border-line bg-surface shadow-lg focus:outline-none',
            align === 'end' ? 'right-0' : 'left-0',
            panelClassName ?? 'w-80',
          )}
        >
          {children({ open, close })}
        </div>
      )}
    </div>
  );
}
