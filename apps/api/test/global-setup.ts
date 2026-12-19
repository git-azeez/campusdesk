/**
 * Runs once before the whole e2e suite: applies migrations to campusdesk_test
 * (never the dev db) and truncates leftover data so runs are reproducible.
 */
import { execFileSync } from 'child_process';
import { join } from 'path';
import { PrismaClient } from '@prisma/client';
import { TEST_DATABASE_URL } from './setup-e2e';

export default async function globalSetup(): Promise<void> {
  const apiRoot = join(__dirname, '..');
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });

  const prisma = new PrismaClient({
    datasources: { db: { url: TEST_DATABASE_URL } },
  });
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE institutions, users, sessions, contact_leads RESTART IDENTITY CASCADE',
  );
  await prisma.$disconnect();
}
