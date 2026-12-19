import { extname, join, resolve } from 'path';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/csv',
]);

export function uploadDir(): string {
  const dir = resolve(process.env.UPLOAD_DIR || './uploads');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function maxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB || '10');
  return mb * 1024 * 1024;
}

/** Randomised on-disk name; the original filename lives in the db. */
export function randomFilename(originalName: string): string {
  const ext = extname(originalName || '')
    .toLowerCase()
    .slice(0, 10);
  return `${randomUUID()}${ext}`;
}

export function storageKeyPath(key: string): string {
  return join(uploadDir(), key);
}
