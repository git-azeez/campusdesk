import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PublishStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import {
  assertTenantAccess,
  buildMeta,
  buildSkipTake,
  tenantWhere,
} from '../common/utils/tenant';
import {
  CreateAnnouncementDto,
  QueryAnnouncementsDto,
  UpdateAnnouncementDto,
} from './dto/announcement.dto';

@Injectable()
export class AnnouncementsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: AuthUser, query: QueryAnnouncementsDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const isStudent = actor.role === Role.STUDENT;

    const where: Prisma.AnnouncementWhereInput = {
      ...tenantWhere(actor),
      deletedAt: null,
      ...(query.status && !isStudent ? { status: query.status } : {}),
      ...(query.audience ? { audience: query.audience } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { body: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      // Students only ever see PUBLISHED, non-expired announcements.
      ...(isStudent
        ? {
            status: PublishStatus.PUBLISHED,
            OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.announcement.count({ where }),
      this.prisma.announcement.findMany({
        where,
        orderBy: [
          { isPinned: 'desc' },
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
        ],
        ...buildSkipTake(page, pageSize),
        include: {
          department: true,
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

  /**
   * Read one announcement by id. The tenant filter is part of the query rather
   * than a check afterwards, so another institution's id and a student asking for
   * a DRAFT both produce the same 404 — the endpoint cannot be used to discover
   * which ids exist.
   */
  async findOne(actor: AuthUser, id: string) {
    const isStudent = actor.role === Role.STUDENT;
    const row = await this.prisma.announcement.findFirst({
      where: {
        id,
        ...tenantWhere(actor),
        deletedAt: null,
        ...(isStudent
          ? {
              status: PublishStatus.PUBLISHED,
              OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
            }
          : {}),
      },
      include: {
        department: true,
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            fullName: true,
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Announcement not found');
    return row;
  }

  async create(actor: AuthUser, dto: CreateAnnouncementDto) {
    if (!actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    if (dto.departmentId) {
      const dept = await this.prisma.department.findFirst({
        where: { id: dto.departmentId, deletedAt: null, ...tenantWhere(actor) },
      });
      if (!dept) throw new BadRequestException('Unknown department');
    }
    const status = dto.status ?? PublishStatus.DRAFT;
    return this.prisma.announcement.create({
      data: {
        title: dto.title,
        body: dto.body,
        audience: dto.audience,
        departmentId: dto.departmentId,
        isPinned: dto.isPinned,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        status,
        publishedAt: status === PublishStatus.PUBLISHED ? new Date() : null,
        authorId: actor.sub,
        institutionId: actor.institutionId,
      } as Prisma.AnnouncementUncheckedCreateInput,
      include: { department: true },
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateAnnouncementDto) {
    const existing = await this.load(actor, id);
    const data: Prisma.AnnouncementUncheckedUpdateInput = { ...dto };
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    if (dto.status === PublishStatus.PUBLISHED && !existing.publishedAt) {
      data.publishedAt = new Date();
    }
    return this.prisma.announcement.update({
      where: { id },
      data,
      include: { department: true },
    });
  }

  async softDelete(actor: AuthUser, id: string) {
    await this.load(actor, id);
    await this.prisma.announcement.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(actor: AuthUser, id: string) {
    const existing = await this.prisma.announcement.findFirst({
      where: { id },
    });
    assertTenantAccess(actor, existing);
    return this.prisma.announcement.update({
      where: { id },
      data: { deletedAt: null },
      include: { department: true },
    });
  }

  async publish(actor: AuthUser, id: string) {
    await this.load(actor, id);
    return this.prisma.announcement.update({
      where: { id },
      data: { status: PublishStatus.PUBLISHED, publishedAt: new Date() },
      include: { department: true },
    });
  }

  async archive(actor: AuthUser, id: string) {
    await this.load(actor, id);
    return this.prisma.announcement.update({
      where: { id },
      data: { status: PublishStatus.ARCHIVED },
      include: { department: true },
    });
  }

  private async load(actor: AuthUser, id: string) {
    const existing = await this.prisma.announcement.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, existing);
    if (ROLE_LEVEL[actor.role] < ROLE_LEVEL.STAFF) {
      throw new BadRequestException('STAFF or higher required');
    }
    return existing;
  }
}
