import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { buildMeta, buildSkipTake } from '../common/utils/tenant';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { IsBooleanString, IsOptional } from 'class-validator';

export class QueryNotificationsDto extends PaginationQueryDto {
  @IsOptional()
  @IsBooleanString()
  unreadOnly?: string;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: AuthUser, query: QueryNotificationsDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.NotificationWhereInput = {
      userId: actor.sub,
      ...(query.unreadOnly === 'true' ? { readAt: null } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...buildSkipTake(page, pageSize),
      }),
    ]);
    return { data: rows, meta: buildMeta(total, page, pageSize) };
  }

  async markRead(actor: AuthUser, id: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId: actor.sub },
    });
    if (!existing) throw new NotFoundException('Notification not found');
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: existing.readAt ?? new Date() },
    });
  }

  async markAllRead(actor: AuthUser) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId: actor.sub, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: count };
  }

  async unreadCount(actor: AuthUser) {
    const count = await this.prisma.notification.count({
      where: { userId: actor.sub, readAt: null },
    });
    return { count };
  }
}
