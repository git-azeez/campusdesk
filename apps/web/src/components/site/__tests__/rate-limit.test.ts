import { describe, it, expect } from 'vitest';
import { SlidingWindowRateLimiter } from '@/app/api/contact/rate-limit';

function limiterWithClock(limit = 3, windowMs = 60_000) {
  let now = 1_000_000;
  const limiter = new SlidingWindowRateLimiter({ limit, windowMs, now: () => now });
  return {
    limiter,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('SlidingWindowRateLimiter', () => {
  it('allows requests up to the limit, then blocks with a retry hint', () => {
    const { limiter } = limiterWithClock(3);
    expect(limiter.take('ip-1').allowed).toBe(true);
    expect(limiter.take('ip-1').allowed).toBe(true);
    expect(limiter.take('ip-1').allowed).toBe(true);
    const blocked = limiter.take('ip-1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(blocked.retryAfterSec).toBeLessThanOrEqual(60);
  });

  it('limits per key — one busy IP cannot lock out another', () => {
    const { limiter } = limiterWithClock(2);
    limiter.take('ip-1');
    limiter.take('ip-1');
    expect(limiter.take('ip-1').allowed).toBe(false);
    expect(limiter.take('ip-2').allowed).toBe(true);
  });

  it('slides: capacity returns as old hits expire, not all at once', () => {
    const { limiter, advance } = limiterWithClock(2, 10_000);
    limiter.take('k'); // t0
    advance(6_000);
    limiter.take('k'); // t0+6s
    advance(5_000); // t0+11s — first hit expired
    expect(limiter.take('k').allowed).toBe(true);
    advance(1_000); // t0+12s — second hit still inside the window
    expect(limiter.take('k').allowed).toBe(false);
    advance(5_000); // t0+17s — both expired
    expect(limiter.take('k').allowed).toBe(true);
  });

  it('sweep() drops fully expired keys and keeps the map bounded', () => {
    const { limiter, advance } = limiterWithClock(5, 10_000);
    for (let i = 0; i < 100; i++) limiter.take(`ip-${i}`);
    expect(limiter.size).toBe(100);
    advance(20_000);
    limiter.take('fresh');
    limiter.sweep();
    expect(limiter.size).toBe(1);
  });

  it('retryAfterSec points at the oldest hit in the window', () => {
    const { limiter, advance } = limiterWithClock(1, 30_000);
    limiter.take('k');
    advance(10_000);
    const blocked = limiter.take('k');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(20);
  });
});
