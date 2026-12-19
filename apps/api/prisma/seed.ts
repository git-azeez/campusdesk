/**
 * `npm run prisma:seed` entry point. Delegates to the same bootstrap used by
 * the Docker CMD so seeding behaves identically everywhere.
 */
import { PrismaClient } from '@prisma/client';
import { bootstrap } from '../src/seed/bootstrap';

const prisma = new PrismaClient();

bootstrap(prisma)
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
