import { Role } from '@prisma/client';

/** Principal extracted from a verified access token. Never trust the client. */
export interface AuthUser {
  sub: string;
  role: Role;
  institutionId: string | null;
  email: string;
}

export const ROLE_LEVEL: Record<Role, number> = {
  STUDENT: 0,
  STAFF: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};
