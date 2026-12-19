'use client';

/**
 * Reply composer shared by the ticket drawer and the full-page ticket view.
 *
 * Staff get an internal-note toggle (notes are never shown to the student —
 * CONTRACT §3 `isInternal`). Everyone gets Cmd/Ctrl+Enter to send, a character
 * count, and the same lightweight formatting the knowledge base uses.
 */
import * as React from 'react';
import { Lock, Send, StickyNote } from 'lucide-react';
import { Alert, Button, Checkbox, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';

const MIN_LENGTH = 2;
const MAX_LENGTH = 4000;

export function ReplyComposer({
  onSubmit,
  submitting,
  canAddInternalNote,
  disabled,
  placeholder = 'Write a reply…',
  label = 'Reply',
  compact,
}: {
  onSubmit: (body: string, isInternal: boolean) => void;
  submitting?: boolean;
  canAddInternalNote?: boolean;
  disabled?: boolean;
  placeholder?: string;
  label?: string;
  compact?: boolean;
}) {
  const [body, setBody] = React.useState('');
  const [internal, setInternal] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();

  const trimmed = body.trim();
  const canSend = trimmed.length >= MIN_LENGTH && !submitting && !disabled;

  const send = React.useCallback(() => {
    if (trimmed.length < MIN_LENGTH) {
      setError(`Write at least ${MIN_LENGTH} characters before sending.`);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    onSubmit(trimmed, canAddInternalNote ? internal : false);
    setBody('');
    setInternal(false);
  }, [trimmed, onSubmit, internal, canAddInternalNote]);

  return (
    <form
      className={cn('space-y-2.5', compact && 'space-y-2')}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor={id} className="cd-label">
        {label}
      </label>

      <Textarea
        id={id}
        ref={textareaRef}
        rows={compact ? 3 : 4}
        value={body}
        maxLength={MAX_LENGTH}
        disabled={disabled || submitting}
        invalid={Boolean(error)}
        placeholder={placeholder}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          setBody(event.target.value);
          if (error) setError(null);
        }}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault();
            send();
          }
        }}
        className={cn(internal && canAddInternalNote && 'border-warn/50 bg-warn-soft/30')}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id={`${id}-hint`} className="text-xs text-muted">
          {error ? (
            <span className="font-medium text-danger" role="alert">
              {error}
            </span>
          ) : (
            <>
              <span className="tabular-nums">{body.length}</span>/{MAX_LENGTH} · Lines starting with <code className="font-mono">-</code>{' '}
              become bullets. Cmd+Enter sends.
            </>
          )}
        </p>

        <div className="flex items-center gap-2">
          {canAddInternalNote && (
            <Checkbox
              label={
                <span className="inline-flex items-center gap-1.5">
                  {internal ? <Lock className="size-3.5 text-[#92600A]" aria-hidden /> : <StickyNote className="size-3.5" aria-hidden />}
                  Internal note
                </span>
              }
              description={internal ? 'Only your team sees this.' : undefined}
              checked={internal}
              disabled={disabled || submitting}
              onChange={(event) => setInternal(event.target.checked)}
            />
          )}
          <Button type="submit" variant={internal && canAddInternalNote ? 'secondary' : 'primary'} size="sm" loading={submitting} disabled={!canSend}>
            <Send aria-hidden />
            {internal && canAddInternalNote ? 'Add note' : 'Send reply'}
          </Button>
        </div>
      </div>

      {internal && canAddInternalNote && (
        <Alert tone="warn" title="Private to your team">
          Internal notes are never shown to the student and never trigger a notification to them.
        </Alert>
      )}
    </form>
  );
}
