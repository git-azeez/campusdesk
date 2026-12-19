import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'campusdesk:isPublic';

/** Opt a route out of the global JwtAuthGuard. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
