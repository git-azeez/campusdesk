import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { healthUrl } from '@/components/site/StatusChecker';

describe('healthUrl derivation', () => {
  const original = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = original;
  });

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it('strips the /api/v1 suffix per the deployment contract', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://campusdesk.eu/api/v1';
    expect(healthUrl()).toBe('https://campusdesk.eu/health');
  });

  it('tolerates trailing slashes', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://campusdesk.eu/api/v1/';
    expect(healthUrl()).toBe('https://campusdesk.eu/health');
  });

  it('works for internal compose URLs', () => {
    process.env.NEXT_PUBLIC_API_URL = 'http://api:4000/api/v1';
    expect(healthUrl()).toBe('http://api:4000/health');
  });

  it('degrades to a relative /health when unset', () => {
    expect(healthUrl()).toBe('/health');
  });
});
