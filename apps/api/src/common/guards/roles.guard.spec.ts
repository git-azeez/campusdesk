import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';

function mockContext(user?: AuthUser): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

function buildGuard(metadata: Role[] | undefined, user?: AuthUser) {
  const reflector = new Reflector();
  jest
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((key: unknown) =>
      key === ROLES_KEY ? metadata : undefined,
    );
  return { guard: new RolesGuard(reflector), ctx: mockContext(user) };
}

const student: AuthUser = {
  sub: 'u1',
  role: Role.STUDENT,
  institutionId: 'i1',
  email: 's@x',
};
const staff: AuthUser = {
  sub: 'u2',
  role: Role.STAFF,
  institutionId: 'i1',
  email: 'st@x',
};
const admin: AuthUser = {
  sub: 'u3',
  role: Role.ADMIN,
  institutionId: 'i1',
  email: 'a@x',
};
const superAdmin: AuthUser = {
  sub: 'u4',
  role: Role.SUPER_ADMIN,
  institutionId: null,
  email: 'sa@x',
};

describe('RolesGuard', () => {
  it('allows everything when no @Roles metadata is set', () => {
    const { guard, ctx } = buildGuard(undefined, student);
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('blocks a STUDENT from STAFF-only routes', () => {
    const { guard, ctx } = buildGuard([Role.STAFF], student);
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('allows higher roles (ADMIN passes a STAFF route)', () => {
    const { guard, ctx } = buildGuard([Role.STAFF], admin);
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows SUPER_ADMIN everywhere', () => {
    const { guard, ctx } = buildGuard([Role.ADMIN], superAdmin);
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('blocks STAFF from ADMIN-only routes', () => {
    const { guard, ctx } = buildGuard([Role.ADMIN], staff);
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('blocks unauthenticated requests', () => {
    const { guard, ctx } = buildGuard([Role.STAFF], undefined);
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
