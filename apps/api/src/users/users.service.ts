import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import {
  assertTenantAccess,
  buildMeta,
  buildSkipTake,
  isSuperAdmin,
  tenantWhere,
} from '../common/utils/tenant';
import { sanitizeUser } from '../common/utils/sanitize';
import {
  CreateUserDto,
  DeactivateUserDto,
  QueryUsersDto,
  UpdateUserDto,
} from './dto/user.dto';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: AuthUser, query: QueryUsersDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.UserWhereInput = {
      ...tenantWhere(actor),
      deletedAt: null,
      ...(query.role ? { role: query.role } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.isActive !== undefined
        ? { isActive: query.isActive === 'true' }
        : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { externalRef: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy = this.parseSort(query.sort);
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy,
        ...buildSkipTake(page, pageSize),
        include: { department: true },
      }),
    ]);
    return {
      data: rows.map((u) => sanitizeUser(u)),
      meta: buildMeta(total, page, pageSize),
    };
  }

  async create(actor: AuthUser, dto: CreateUserDto) {
    if (!isSuperAdmin(actor) && !actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    if (
      dto.role === Role.SUPER_ADMIN ||
      (!isSuperAdmin(actor) && ROLE_LEVEL[dto.role] > ROLE_LEVEL[actor.role])
    ) {
      throw new ForbiddenException('Cannot create a user with a higher role');
    }
    if (dto.departmentId) {
      const dept = await this.prisma.department.findFirst({
        where: { id: dto.departmentId, ...tenantWhere(actor) },
      });
      if (!dept) throw new BadRequestException('Unknown departmentId');
    }
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: { email, institutionId: actor.institutionId ?? undefined },
    });
    if (existing) throw new ConflictException('Email already in use');

    const { password, ...rest } = dto;
    const user = await this.prisma.user.create({
      data: {
        ...rest,
        email,
        fullName: `${dto.firstName} ${dto.lastName}`.trim(),
        passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        institutionId: isSuperAdmin(actor) ? null : actor.institutionId,
      },
      include: { department: true },
    });
    return sanitizeUser(user);
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, target);
    if (
      dto.role &&
      (dto.role === Role.SUPER_ADMIN ||
        (!isSuperAdmin(actor) &&
          (ROLE_LEVEL[dto.role] > ROLE_LEVEL[actor.role] ||
            ROLE_LEVEL[target.role] > ROLE_LEVEL[actor.role])))
    ) {
      throw new ForbiddenException('Cannot escalate roles');
    }
    const { password, ...rest } = dto;
    const data: Prisma.UserUpdateInput = { ...rest };
    if (dto.firstName || dto.lastName) {
      data.fullName =
        `${dto.firstName ?? target.firstName} ${dto.lastName ?? target.lastName}`.trim();
    }
    if (password) {
      data.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    }
    const user = await this.prisma.user.update({
      where: { id },
      data,
      include: { department: true },
    });
    return sanitizeUser(user);
  }

  async softDelete(actor: AuthUser, id: string) {
    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, target);
    if (target.id === actor.sub) {
      throw new BadRequestException('You cannot delete your own account');
    }
    if (
      !isSuperAdmin(actor) &&
      ROLE_LEVEL[target.role] > ROLE_LEVEL[actor.role]
    ) {
      throw new ForbiddenException('Cannot delete a user with a higher role');
    }
    await this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  async restore(actor: AuthUser, id: string) {
    const target = await this.prisma.user.findFirst({ where: { id } });
    assertTenantAccess(actor, target);
    const user = await this.prisma.user.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
      include: { department: true },
    });
    return sanitizeUser(user);
  }

  async setActive(actor: AuthUser, id: string, dto: DeactivateUserDto) {
    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, target);
    if (
      !isSuperAdmin(actor) &&
      ROLE_LEVEL[target.role] > ROLE_LEVEL[actor.role]
    ) {
      throw new ForbiddenException('Cannot modify a user with a higher role');
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: { isActive: dto.isActive },
      include: { department: true },
    });
    return sanitizeUser(user);
  }

  private parseSort(sort?: string): Prisma.UserOrderByWithRelationInput {
    switch (sort) {
      case 'name':
        return { firstName: 'asc' };
      case '-name':
        return { firstName: 'desc' };
      case 'createdAt':
        return { createdAt: 'asc' };
      case '-createdAt':
      default:
        return { createdAt: 'desc' };
    }
  }
}
