import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { assertTenantAccess, tenantWhere } from '../common/utils/tenant';
import { CreateDepartmentDto, UpdateDepartmentDto } from './dto/department.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(actor: AuthUser) {
    return this.prisma.department.findMany({
      where: { ...tenantWhere(actor), deletedAt: null },
      orderBy: { name: 'asc' },
      include: { _count: { select: { users: true, tickets: true } } },
    });
  }

  async findOne(actor: AuthUser, id: string) {
    const dept = await this.prisma.department.findFirst({
      where: { id, deletedAt: null, ...tenantWhere(actor) },
      include: { _count: { select: { users: true, tickets: true } } },
    });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async create(actor: AuthUser, dto: CreateDepartmentDto) {
    if (!actor.institutionId) {
      throw new ConflictException('No institution context');
    }
    const existing = await this.prisma.department.findFirst({
      where: { institutionId: actor.institutionId, code: dto.code },
    });
    if (existing) {
      throw new ConflictException('Department code already in use');
    }
    return this.prisma.department.create({
      data: {
        ...dto,
        institutionId: actor.institutionId,
      } as Prisma.DepartmentUncheckedCreateInput,
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateDepartmentDto) {
    const dept = await this.prisma.department.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, dept);
    if (dto.code && dto.code !== dept.code) {
      const existing = await this.prisma.department.findFirst({
        where: { institutionId: dept.institutionId, code: dto.code },
      });
      if (existing) {
        throw new ConflictException('Department code already in use');
      }
    }
    return this.prisma.department.update({ where: { id }, data: dto });
  }

  async softDelete(actor: AuthUser, id: string) {
    const dept = await this.prisma.department.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, dept);
    await this.prisma.department.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  async restore(actor: AuthUser, id: string) {
    const dept = await this.prisma.department.findFirst({ where: { id } });
    assertTenantAccess(actor, dept);
    return this.prisma.department.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
    });
  }
}
