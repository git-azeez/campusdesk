import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import { UpdateInstitutionDto } from './dto/update-institution.dto';

/**
 * What the portal chrome renders for every signed-in role: the sidebar logo, the
 * institution name, the brand colour and the support address.
 */
const BRANDING_SELECT = {
  id: true,
  name: true,
  slug: true,
  website: true,
  supportEmail: true,
  logoUrl: true,
  primaryColor: true,
  address: true,
  country: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.InstitutionSelect;

@Injectable()
export class InstitutionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Always scoped to the caller's own institution, so there is no cross-tenant
   * read here. `ticketSeq` is deliberately never returned to any client: it is
   * the counter behind `CD-<year>-<n>`, and publishing it would make future
   * ticket references predictable. `plan` and `settings` are commercial and
   * administrative config, so they stay with ADMIN and above.
   */
  async findForUser(actor: AuthUser) {
    if (!actor.institutionId) {
      throw new BadRequestException(
        'SUPER_ADMIN without an institution has no institution profile',
      );
    }
    const isManager = ROLE_LEVEL[actor.role] >= ROLE_LEVEL[Role.ADMIN];
    return this.prisma.institution.findUnique({
      where: { id: actor.institutionId },
      select: {
        ...BRANDING_SELECT,
        ...(isManager ? { plan: true, settings: true } : {}),
      },
    });
  }

  async updateForUser(actor: AuthUser, dto: UpdateInstitutionDto) {
    if (!actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    return this.prisma.institution.update({
      where: { id: actor.institutionId },
      data: dto as Prisma.InstitutionUpdateInput,
    });
  }
}
