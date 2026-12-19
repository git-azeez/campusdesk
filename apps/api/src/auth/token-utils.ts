import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/** Opaque refresh token: 32 random bytes, hex-encoded. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('hex');
}

/** Only the sha256 hash of a refresh token is ever persisted. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Length-safe constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
