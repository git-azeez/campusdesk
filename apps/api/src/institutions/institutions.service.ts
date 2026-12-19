import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { UpdateInstitutionDto } from './dto/update-institution.dto';

@Injectable()
export class InstitutionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findForUser(actor: AuthUser) {
    if (!actor.institutionId) {
      throw new BadRequestException(
        'SUPER_ADMIN without an institution has no institution profile',
      );
    }
    return this.prisma.institution.findUnique({
      where: { id: actor.institutionId },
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
