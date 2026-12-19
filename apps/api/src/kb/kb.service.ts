import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import {
  assertTenantAccess,
  buildMeta,
  buildSkipTake,
  tenantWhere,
} from '../common/utils/tenant';
import { slugify } from '../categories/categories.service';
import {
  CreateKbArticleDto,
  QueryKbDto,
  UpdateKbArticleDto,
} from './dto/kb.dto';

@Injectable()
export class KbService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: AuthUser, query: QueryKbDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    const where: Prisma.KnowledgeArticleWhereInput = {
      ...tenantWhere(actor),
      deletedAt: null,
      ...(isStaff ? {} : { isPublished: true }),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { body: { contains: query.search, mode: 'insensitive' } },
              { excerpt: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.knowledgeArticle.count({ where }),
      this.prisma.knowledgeArticle.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...buildSkipTake(page, pageSize),
        include: {
          category: true,
          author: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              fullName: true,
            },
          },
        },
      }),
    ]);
    return { data: rows, meta: buildMeta(total, page, pageSize) };
  }

  /** GET /kb/:slug — increments views. */
  async findBySlug(actor: AuthUser, slug: string) {
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    const article = await this.prisma.knowledgeArticle.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...tenantWhere(actor),
        ...(isStaff ? {} : { isPublished: true }),
      },
      include: {
        category: true,
        author: {
          select: { id: true, firstName: true, lastName: true, fullName: true },
        },
      },
    });
    if (!article) throw new NotFoundException('Article not found');
    await this.prisma.knowledgeArticle.updateMany({
      where: { id: article.id },
      data: { views: { increment: 1 } },
    });
    return { ...article, views: article.views + 1 };
  }

  async create(actor: AuthUser, dto: CreateKbArticleDto) {
    if (!actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, deletedAt: null, ...tenantWhere(actor) },
      });
      if (!category) throw new BadRequestException('Unknown category');
    }
    const slug = await this.uniqueSlug(actor.institutionId, slugify(dto.title));
    return this.prisma.knowledgeArticle.create({
      data: {
        title: dto.title,
        slug,
        body: dto.body,
        categoryId: dto.categoryId,
        excerpt: dto.excerpt,
        isPublished: dto.isPublished ?? true,
        authorId: actor.sub,
        institutionId: actor.institutionId,
      } as Prisma.KnowledgeArticleUncheckedCreateInput,
      include: { category: true },
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateKbArticleDto) {
    const existing = await this.prisma.knowledgeArticle.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, existing);
    const data: Prisma.KnowledgeArticleUncheckedUpdateInput = { ...dto };
    if (dto.title && slugify(dto.title) !== existing.slug) {
      data.slug = await this.uniqueSlug(
        existing.institutionId,
        slugify(dto.title),
      );
    }
    return this.prisma.knowledgeArticle.update({
      where: { id },
      data,
      include: { category: true },
    });
  }

  async softDelete(actor: AuthUser, id: string) {
    const existing = await this.prisma.knowledgeArticle.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, existing);
    await this.prisma.knowledgeArticle.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(actor: AuthUser, id: string) {
    const existing = await this.prisma.knowledgeArticle.findFirst({
      where: { id },
    });
    assertTenantAccess(actor, existing);
    return this.prisma.knowledgeArticle.update({
      where: { id },
      data: { deletedAt: null },
      include: { category: true },
    });
  }

  private async uniqueSlug(institutionId: string, base: string) {
    let slug = base;
    let suffix = 2;
    for (;;) {
      const existing = await this.prisma.knowledgeArticle.findFirst({
        where: { institutionId, slug },
        select: { id: true },
      });
      if (!existing) return slug;
      slug = `${base}-${suffix++}`;
      if (suffix > 100) throw new ConflictException('Could not derive a slug');
    }
  }
}
