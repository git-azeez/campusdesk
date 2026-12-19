import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { assertTenantAccess, tenantWhere } from '../common/utils/tenant';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'item'
  );
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(actor: AuthUser, includeDeleted = false) {
    return this.prisma.category.findMany({
      where: {
        ...tenantWhere(actor),
        ...(includeDeleted ? {} : { deletedAt: null }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { tickets: true } } },
    });
  }

  async findOne(actor: AuthUser, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, deletedAt: null, ...tenantWhere(actor) },
      include: { _count: { select: { tickets: true } } },
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async create(actor: AuthUser, dto: CreateCategoryDto) {
    if (!actor.institutionId) {
      throw new ConflictException('No institution context');
    }
    const slug = dto.slug ?? slugify(dto.name);
    const existing = await this.prisma.category.findFirst({
      where: { institutionId: actor.institutionId, slug },
    });
    if (existing) throw new ConflictException('Category slug already in use');
    return this.prisma.category.create({
      data: {
        ...dto,
        slug,
        institutionId: actor.institutionId,
      } as Prisma.CategoryUncheckedCreateInput,
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, category);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async softDelete(actor: AuthUser, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, category);
    await this.prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  async restore(actor: AuthUser, id: string) {
    const category = await this.prisma.category.findFirst({ where: { id } });
    assertTenantAccess(actor, category);
    return this.prisma.category.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
    });
  }
}
