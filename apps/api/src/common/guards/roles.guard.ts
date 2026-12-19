import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser, ROLE_LEVEL } from '../interfaces/auth-user.interface';

/** Enforces the minimum role declared with @Roles(...). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new ForbiddenException('Authenticated user required');
    }
    const minimum = Math.min(...required.map((r) => ROLE_LEVEL[r]));
    if (ROLE_LEVEL[user.role] < minimum) {
      throw new ForbiddenException(
        `Requires role ${required.join(' or ')} or higher`,
      );
    }
    return true;
  }
}
