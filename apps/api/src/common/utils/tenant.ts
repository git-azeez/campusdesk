import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../interfaces/auth-user.interface';

/**
 * Tenant scoping helpers. `institutionId` ALWAYS comes from the verified JWT
 * (AuthUser), never from body/query/header. SUPER_ADMIN bypasses scoping.
 */

export type TenantWhere = { institutionId?: string };

/** Prisma where-fragment limiting rows to the caller's institution. */
export function tenantWhere(user: AuthUser): TenantWhere {
  if (user.role === 'SUPER_ADMIN' || !user.institutionId) return {};
  return { institutionId: user.institutionId };
}

export function isSuperAdmin(user: AuthUser): boolean {
  return user.role === 'SUPER_ADMIN';
}

/**
 * Throws 404 (never 403) when the row is missing or belongs to another
 * tenant, so cross-tenant probes cannot discover resource existence.
 */
export function assertTenantAccess(
  user: AuthUser,
  row: { institutionId: string | null } | null | undefined,
): void {
  if (!row) throw new NotFoundException('Resource not found');
  if (isSuperAdmin(user)) return;
  if (row.institutionId !== user.institutionId) {
    throw new NotFoundException('Resource not found');
  }
}

/** A STUDENT asking for scope=all silently gets scope=mine. */
export function resolveTicketScope(
  user: AuthUser,
  requested?: 'mine' | 'all',
): 'mine' | 'all' {
  if (user.role === 'STUDENT') return 'mine';
  return requested === 'all' ? 'all' : 'mine';
}

export function buildSkipTake(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function buildMeta(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export { Prisma };
