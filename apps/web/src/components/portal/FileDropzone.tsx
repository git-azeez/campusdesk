'use client';

/**
 * Drag-and-drop file picker. Used by the new-ticket form and by the ticket
 * detail attachment list, so upload affordances behave identically everywhere.
 *
 * The real `<input type="file">` is visually hidden but stays in the a11y tree
 * and is labelled, so keyboard and screen-reader users get the same control.
 */
import * as React from 'react';
import { Paperclip, UploadCloud, X } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';

export interface FileDropzoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label: string;
  hint?: React.ReactNode;
  uploading?: boolean;
  disabled?: boolean;
  className?: string;
}

export function FileDropzone({
  onFiles,
  accept,
  multiple = true,
  label,
  hint,
  uploading,
  disabled,
  className,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const id = React.useId();

  const handleFiles = React.useCallback(
    (list: FileList | null) => {
      if (!list || list.length === 0) return;
      onFiles(Array.from(list));
    },
    [onFiles],
  );

  return (
    <div className={className}>
      <label
        htmlFor={id}
        onDragOver={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer?.files ?? null);
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed px-4 py-6 text-center transition-colors',
          dragging ? 'border-brand-500 bg-brand-50' : 'border-line-strong bg-canvas/60 hover:border-brand-300 hover:bg-brand-50/40',
          disabled && 'cursor-not-allowed opacity-60 hover:border-line-strong hover:bg-canvas/60',
          'focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/12',
        )}
      >
        <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600 [&_svg]:size-4" aria-hidden>
          {uploading ? <Spinner /> : dragging ? <UploadCloud /> : <Paperclip />}
        </span>
        <span className="text-sm font-medium text-ink-soft">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled || uploading}
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = '';
          }}
          className="sr-only"
        />
      </label>
    </div>
  );
}

/** Row for a file that has been chosen or already uploaded. */
export function FileRow({
  filename,
  sizeBytes,
  onRemove,
  uploading,
  error,
  href,
}: {
  filename: string;
  sizeBytes?: number | null;
  onRemove?: () => void;
  uploading?: boolean;
  error?: string | null;
  href?: string | null;
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-control border bg-surface px-3 py-2',
        error ? 'border-danger/40 bg-danger-soft/40' : 'border-line',
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-canvas text-muted [&_svg]:size-4" aria-hidden>
        {uploading ? <Spinner /> : <Paperclip />}
      </span>
      <span className="min-w-0 flex-1">
        {href ? (
          <a href={href} className="cd-link block truncate text-sm font-medium" download>
            {filename}
          </a>
        ) : (
          <span className="block truncate text-sm font-medium text-ink">{filename}</span>
        )}
        <span className="block text-xs text-muted">
          {error ? <span className="text-danger">{error}</span> : formatBytes(sizeBytes)}
        </span>
      </span>
      {onRemove && (
        <Button variant="ghost" size="iconSm" aria-label={`Remove ${filename}`} onClick={onRemove} disabled={uploading}>
          <X aria-hidden />
        </Button>
      )}
    </li>
  );
}
