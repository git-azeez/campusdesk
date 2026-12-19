'use client';

import * as React from 'react';
import { Modal } from '@/components/ui';
import { SHORTCUTS } from '@/lib/portal/shortcuts';

export function ShortcutsOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="The desk is faster without the mouse. Shortcuts never fire while you are typing in a field."
      size="sm"
    >
      <dl className="divide-y divide-line">
        {SHORTCUTS.map((shortcut) => (
          <div key={shortcut.label} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-sm text-ink-soft">{shortcut.label}</dt>
            <dd className="flex shrink-0 items-center gap-1">
              {shortcut.keys.map((key) => (
                <kbd
                  key={key}
                  className="rounded border border-line-strong bg-canvas px-1.5 py-0.5 font-mono text-2xs font-semibold text-muted shadow-sm"
                >
                  {key}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
