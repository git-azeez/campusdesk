import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'campusdesk:roles';

/**
 * Require a minimum role level. Levels: STUDENT < STAFF < ADMIN < SUPER_ADMIN.
 * `@Roles('STAFF')` allows STAFF, ADMIN and SUPER_ADMIN.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
