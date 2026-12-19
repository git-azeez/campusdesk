'use client';

/**
 * Attachment list for a ticket. Students and staff can both add files while the
 * ticket is live; the dropzone is only rendered when the caller says so.
 */
import * as React from 'react';
import { Paperclip } from 'lucide-react';
import { formatBytes, timeAgo } from '@/lib/format';
import type { Attachment } from '@/lib/api/types';
import { FileDropzone } from './FileDropzone';

export function AttachmentList({
  attachments,
  onUpload,
  uploading,
  canUpload,
  accept,
}: {
  attachments?: Attachment[] | null;
  onUpload?: (file: File) => void;
  uploading?: boolean;
  canUpload?: boolean;
  accept?: string;
}) {
  const items = attachments ?? [];

  return (
    <div className="space-y-3">
      {items.length === 0 && !canUpload ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Paperclip className="size-3.5" aria-hidden />
          No files attached.
        </p>
      ) : null}

      {items.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((attachment) => (
            <li key={attachment.id}>
              <a
                href={attachment.url ?? '#'}
                download={attachment.filename}
                aria-disabled={attachment.url ? undefined : true}
                className="flex items-start gap-3 rounded-control border border-line bg-surface px-3 py-2.5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-canvas text-muted [&_svg]:size-4" aria-hidden>
                  <Paperclip />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{attachment.filename}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {formatBytes(attachment.sizeBytes)}
                    {attachment.uploadedBy ? ` · ${attachment.uploadedBy.firstName}` : ''} · {timeAgo(attachment.createdAt)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {canUpload && onUpload && (
        <FileDropzone
          onFiles={(files) => files.forEach((file) => onUpload(file))}
          accept={accept}
          uploading={uploading}
          label="Add a file"
          hint="Drop a screenshot, transcript or receipt — it helps the desk answer first time."
        />
      )}
    </div>
  );
}
