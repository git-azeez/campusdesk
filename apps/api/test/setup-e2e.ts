/**
 * Loaded via jest `setupFiles` BEFORE any test module (and before
 * ConfigModule reads .env). Points the whole e2e suite at campusdesk_test —
 * never at the dev database. dotenv does not override existing process.env
 * values, so apps/api/.env cannot clobber these.
 */
import { tmpdir } from 'os';
import { join } from 'path';

// CI (cloudbuild.yaml) exports TEST_DATABASE_URL pointing at its throwaway
// Postgres container; the default below is the local dev instance.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://campusdesk:35d18faf6d71c445641d69d096891dc0@localhost:5432/campusdesk_test?schema=public';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL_DAYS = '30';
process.env.INTERNAL_TOKEN = 'test-internal-token';
process.env.SEED_DEMO = 'false';
process.env.UPLOAD_DIR = join(tmpdir(), 'campusdesk-e2e-uploads');
process.env.MAX_UPLOAD_MB = '10';
process.env.SMTP_HOST = '';
process.env.CORS_ORIGIN = 'http://localhost:3000';
