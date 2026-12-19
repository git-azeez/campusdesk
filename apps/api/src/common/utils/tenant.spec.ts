import { NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../interfaces/auth-user.interface';
import {
  assertTenantAccess,
  buildMeta,
  resolveTicketScope,
  tenantWhere,
} from './tenant';

const student: AuthUser = {
  sub: 'u1',
  role: Role.STUDENT,
  institutionId: 'instA',
  email: 's@x',
};
const staff: AuthUser = {
  sub: 'u2',
  role: Role.STAFF,
  institutionId: 'instA',
  email: 'st@x',
};
const superAdmin: AuthUser = {
  sub: 'u3',
  role: Role.SUPER_ADMIN,
  institutionId: null,
  email: 'sa@x',
};

describe('tenantWhere', () => {
  it('scopes queries to the JWT institutionId', () => {
    expect(tenantWhere(staff)).toEqual({ institutionId: 'instA' });
    expect(tenantWhere(student)).toEqual({ institutionId: 'instA' });
  });

  it('returns no filter for SUPER_ADMIN', () => {
    expect(tenantWhere(superAdmin)).toEqual({});
  });
});

describe('assertTenantAccess', () => {
  it('passes for rows in the same institution', () => {
    expect(() =>
      assertTenantAccess(staff, { institutionId: 'instA' }),
    ).not.toThrow();
  });

  it('throws 404 (not 403) for cross-tenant rows — no existence leak', () => {
    expect(() => assertTenantAccess(staff, { institutionId: 'instB' })).toThrow(
      NotFoundException,
    );
  });

  it('throws 404 for missing rows', () => {
    expect(() => assertTenantAccess(staff, null)).toThrow(NotFoundException);
  });

  it('lets SUPER_ADMIN read any tenant', () => {
    expect(() =>
      assertTenantAccess(superAdmin, { institutionId: 'instB' }),
    ).not.toThrow();
  });
});

describe('resolveTicketScope', () => {
  it('forces scope=mine for students even when they ask for all', () => {
    expect(resolveTicketScope(student, 'all')).toBe('mine');
    expect(resolveTicketScope(student, 'mine')).toBe('mine');
    expect(resolveTicketScope(student, undefined)).toBe('mine');
  });

  it('honours scope=all for staff and above', () => {
    expect(resolveTicketScope(staff, 'all')).toBe('all');
    expect(resolveTicketScope(staff, 'mine')).toBe('mine');
    expect(resolveTicketScope(staff, undefined)).toBe('mine');
  });
});

describe('buildMeta', () => {
  it('computes the paginated envelope meta', () => {
    expect(buildMeta(95, 2, 20)).toEqual({
      total: 95,
      page: 2,
      pageSize: 20,
      totalPages: 5,
    });
    expect(buildMeta(0, 1, 20).totalPages).toBe(1);
  });
});
