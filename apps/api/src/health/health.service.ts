import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface HealthReport {
  status: 'ok';
  uptime: number;
  version: string;
  db: 'up' | 'down';
}

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthReport> {
    let db: 'up' | 'down' = 'up';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'down';
    }
    const report: HealthReport = {
      status: 'ok',
      uptime: Math.round(process.uptime()),
      version: process.env.npm_package_version ?? '1.0.0',
      db,
    };
    if (db === 'down') {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }
}
