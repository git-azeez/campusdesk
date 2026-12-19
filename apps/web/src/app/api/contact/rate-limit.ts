/**
 * In-memory sliding-window rate limiter for the public contact endpoint.
 * Pure and injectable (clock + bucket) so it is unit-testable without timers.
 * State lives per Next.js server process — adequate for a single-VM deployment;
 * the upstream API applies its own limit as the second line of defence.
 */
export interface RateResult {
  allowed: boolean;
  /** Seconds until the oldest hit in the window expires (0 when allowed). */
  retryAfterSec: number;
}

export interface RateOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  private now: () => number;

  constructor({ limit, windowMs, now = () => Date.now() }: RateOptions) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  /** Record a hit for `key` and report whether it is within the limit. */
  take(key: string): RateResult {
    const t = this.now();
    const cutoff = t - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + this.windowMs - t) / 1000));
      return { allowed: false, retryAfterSec };
    }

    recent.push(t);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  }

  /** Drop keys whose window has fully expired — keeps the map bounded. */
  sweep(): void {
    const cutoff = this.now() - this.windowMs;
    const expired: string[] = [];
    this.hits.forEach((timestamps, key) => {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) expired.push(key);
      else this.hits.set(key, recent);
    });
    for (let i = 0; i < expired.length; i++) this.hits.delete(expired[i]);
  }

  get size(): number {
    return this.hits.size;
  }
}
