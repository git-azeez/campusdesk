import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  Prisma,
  Role,
  TicketPriority,
  TicketStatus,
  Ticket,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import {
  assertTenantAccess,
  buildMeta,
  buildSkipTake,
  isSuperAdmin,
  resolveTicketScope,
  tenantWhere,
} from '../common/utils/tenant';
import {
  avgHours,
  average,
  buildTrend,
  canReopen,
  computeDueAt,
  formatTicketRef,
  isAllowedTransition,
} from './ticket-utils';
import {
  CreateCommentDto,
  CreateTicketDto,
  QueryTicketsDto,
  RateTicketDto,
  UpdateTicketDto,
} from './dto/ticket.dto';

const USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  fullName: true,
  email: true,
  role: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class TicketsService {
  private readonly logger = new Logger(TicketsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- listing

  async findAll(actor: AuthUser, query: QueryTicketsDto) {
    await this.evaluateSlaBreaches(actor);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const scope = resolveTicketScope(actor, query.scope as 'mine' | 'all');

    const where: Prisma.TicketWhereInput = {
      ...tenantWhere(actor),
      deletedAt: null,
      ...(scope === 'mine' ? { createdById: actor.sub } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { ref: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.TicketOrderByWithRelationInput =
      query.sort === 'createdAt'
        ? { createdAt: 'asc' }
        : query.sort === 'dueAt'
          ? { dueAt: 'asc' }
          : query.sort === 'priority'
            ? { priority: 'desc' }
            : { createdAt: 'desc' };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.findMany({
        where,
        orderBy,
        ...buildSkipTake(page, pageSize),
        include: {
          category: true,
          department: true,
          createdBy: { select: USER_SELECT },
          assignedTo: { select: USER_SELECT },
          _count: { select: { comments: true, attachments: true } },
        },
      }),
    ]);
    return { data: rows, meta: buildMeta(total, page, pageSize) };
  }

  async findOne(actor: AuthUser, id: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        department: true,
        createdBy: { select: USER_SELECT },
        assignedTo: { select: USER_SELECT },
        _count: { select: { comments: true, attachments: true } },
        attachments: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
        },
        events: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: USER_SELECT } },
        },
      },
    });
    assertTenantAccess(actor, ticket);
    if (actor.role === Role.STUDENT && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }

    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    const comments = await this.prisma.ticketComment.findMany({
      where: {
        ticketId: ticket.id,
        deletedAt: null,
        ...(isStaff ? {} : { isInternal: false }),
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { author: { select: USER_SELECT } },
    });
    return { ...ticket, comments: comments.reverse() };
  }

  // ---------------------------------------------------------------- create

  async create(actor: AuthUser, dto: CreateTicketDto) {
    if (!actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    const category = await this.prisma.category.findFirst({
      where: {
        id: dto.categoryId,
        deletedAt: null,
        isActive: true,
        institutionId: actor.institutionId,
      },
    });
    if (!category)
      throw new BadRequestException('Unknown or inactive category');

    let departmentId: string | null = dto.departmentId ?? null;
    if (!departmentId && category.defaultDepartmentId) {
      departmentId = category.defaultDepartmentId;
    }
    if (dto.departmentId) {
      const dept = await this.prisma.department.findFirst({
        where: {
          id: dto.departmentId,
          deletedAt: null,
          institutionId: actor.institutionId,
        },
      });
      if (!dept) throw new BadRequestException('Unknown department');
    }

    const createdAt = new Date();
    const dueAt = computeDueAt(createdAt, category.defaultSlaHours);

    const ticket = await this.prisma.$transaction(async (tx) => {
      // Atomic ref generation via Institution.ticketSeq.
      const institution = await tx.institution.update({
        where: { id: actor.institutionId },
        data: { ticketSeq: { increment: 1 } },
      });
      const ref = formatTicketRef(
        createdAt.getFullYear(),
        institution.ticketSeq,
      );
      const created = await tx.ticket.create({
        data: {
          institutionId: actor.institutionId,
          ref,
          title: dto.title,
          description: dto.description,
          categoryId: category.id,
          departmentId,
          priority: dto.priority ?? TicketPriority.MEDIUM,
          tags: dto.tags ?? [],
          createdById: actor.sub,
          createdAt,
          dueAt,
        },
        include: {
          category: true,
          department: true,
          createdBy: { select: USER_SELECT },
        },
      });
      await tx.ticketEvent.create({
        data: {
          ticketId: created.id,
          actorId: actor.sub,
          type: 'CREATED',
          toValue: created.status,
          meta: { ref },
        },
      });
      if (dto.attachmentIds?.length) {
        await tx.attachment.updateMany({
          where: {
            id: { in: dto.attachmentIds },
            uploadedById: actor.sub,
            institutionId: actor.institutionId,
            ticketId: null,
            deletedAt: null,
          },
          data: { ticketId: created.id },
        });
      }
      return created;
    });
    return ticket;
  }

  // ---------------------------------------------------------------- update

  async update(actor: AuthUser, id: string, dto: UpdateTicketDto) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, ticket);

    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff) {
      if (ticket.createdById !== actor.sub) {
        throw new NotFoundException('Ticket not found');
      }
      this.assertStudentMayEdit(ticket, dto);
    }

    const data: Prisma.TicketUncheckedUpdateInput = {};
    const events: Prisma.TicketEventCreateManyInput[] = [];
    const notifications: Prisma.NotificationCreateManyInput[] = [];

    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.tags !== undefined) data.tags = dto.tags;
    if (dto.dueAt !== undefined) data.dueAt = new Date(dto.dueAt);

    if (dto.categoryId !== undefined && dto.categoryId !== ticket.categoryId) {
      if (!isStaff) throw new ForbiddenException('Not allowed');
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, deletedAt: null, ...tenantWhere(actor) },
      });
      if (!category) throw new BadRequestException('Unknown category');
      data.categoryId = category.id;
    }
    if (
      dto.departmentId !== undefined &&
      dto.departmentId !== ticket.departmentId
    ) {
      if (!isStaff) throw new ForbiddenException('Not allowed');
      const dept = await this.prisma.department.findFirst({
        where: { id: dto.departmentId, deletedAt: null, ...tenantWhere(actor) },
      });
      if (!dept) throw new BadRequestException('Unknown department');
      data.departmentId = dept.id;
    }
    if (
      dto.priority !== undefined &&
      dto.priority !== ticket.priority &&
      isStaff
    ) {
      data.priority = dto.priority;
      events.push({
        ticketId: ticket.id,
        actorId: actor.sub,
        type: 'PRIORITY_CHANGED',
        fromValue: ticket.priority,
        toValue: dto.priority,
      });
    }

    // Assignment (STAFF+). Assigning an OPEN ticket acknowledges it → IN_PROGRESS.
    let nextStatus: TicketStatus | undefined =
      dto.status !== undefined && dto.status !== ticket.status
        ? dto.status
        : undefined;
    if (dto.assignedToId !== undefined && isStaff) {
      const assignee = await this.prisma.user.findFirst({
        where: {
          id: dto.assignedToId,
          deletedAt: null,
          isActive: true,
          ...tenantWhere(actor),
        },
      });
      if (!assignee || ROLE_LEVEL[assignee.role] < ROLE_LEVEL.STAFF) {
        throw new BadRequestException(
          'Assignee must be active staff in your institution',
        );
      }
      if (assignee.id !== ticket.assignedToId) {
        data.assignedToId = assignee.id;
        events.push({
          ticketId: ticket.id,
          actorId: actor.sub,
          type: 'ASSIGNED',
          fromValue: ticket.assignedToId,
          toValue: assignee.id,
          meta: { assigneeEmail: assignee.email },
        });
        notifications.push({
          userId: assignee.id,
          type: NotificationType.TICKET_ASSIGNED,
          title: `Ticket ${ticket.ref} assigned to you`,
          body: ticket.title,
          link: `/tickets/${ticket.id}`,
        });
        if (ticket.status === TicketStatus.OPEN && !nextStatus) {
          nextStatus = TicketStatus.IN_PROGRESS; // assign == acknowledge
        }
      }
    }

    if (nextStatus && nextStatus !== ticket.status) {
      this.assertTransition(actor, ticket, nextStatus);
      data.status = nextStatus;
      if (nextStatus === TicketStatus.RESOLVED) data.resolvedAt = new Date();
      if (nextStatus === TicketStatus.CLOSED) data.closedAt = new Date();
      if (nextStatus === TicketStatus.OPEN) {
        data.resolvedAt = null;
        data.closedAt = null;
      }
      events.push({
        ticketId: ticket.id,
        actorId: actor.sub,
        type: 'STATUS_CHANGED',
        fromValue: ticket.status,
        toValue: nextStatus,
      });
      const notifyUserIds = new Set<string>();
      if (ticket.createdById !== actor.sub)
        notifyUserIds.add(ticket.createdById);
      if (ticket.assignedToId && ticket.assignedToId !== actor.sub) {
        notifyUserIds.add(ticket.assignedToId);
      }
      for (const userId of notifyUserIds) {
        notifications.push({
          userId,
          type: NotificationType.TICKET_STATUS,
          title: `Ticket ${ticket.ref} is now ${nextStatus}`,
          body: ticket.title,
          link: `/tickets/${ticket.id}`,
        });
      }
    }

    const touched = Object.keys(dto).filter(
      (k) => !['status', 'priority', 'assignedToId'].includes(k),
    );
    if (touched.length > 0) {
      events.push({
        ticketId: ticket.id,
        actorId: actor.sub,
        type: 'UPDATED',
        meta: { fields: touched },
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const t = await tx.ticket.update({
        where: { id: ticket.id },
        data,
        include: {
          category: true,
          department: true,
          createdBy: { select: USER_SELECT },
          assignedTo: { select: USER_SELECT },
        },
      });
      if (events.length) await tx.ticketEvent.createMany({ data: events });
      if (notifications.length) {
        await tx.notification.createMany({ data: notifications });
      }
      return t;
    });
    return updated;
  }

  async softDelete(actor: AuthUser, id: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, deletedAt: null },
    });
    assertTenantAccess(actor, ticket);
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }
    await this.prisma.$transaction([
      this.prisma.ticket.update({
        where: { id },
        data: { deletedAt: new Date() },
      }),
      this.prisma.ticketEvent.create({
        data: {
          ticketId: id,
          actorId: actor.sub,
          type: 'DELETED',
          fromValue: ticket.status,
        },
      }),
    ]);
  }

  async restore(actor: AuthUser, id: string) {
    const ticket = await this.prisma.ticket.findFirst({ where: { id } });
    assertTenantAccess(actor, ticket);
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }
    const restored = await this.prisma.$transaction(async (tx) => {
      const t = await tx.ticket.update({
        where: { id },
        data: { deletedAt: null },
        include: {
          category: true,
          createdBy: { select: USER_SELECT },
          assignedTo: { select: USER_SELECT },
        },
      });
      await tx.ticketEvent.create({
        data: {
          ticketId: id,
          actorId: actor.sub,
          type: 'RESTORED',
          toValue: t.status,
        },
      });
      return t;
    });
    return restored;
  }

  // -------------------------------------------------------------- comments

  async addComment(actor: AuthUser, ticketId: string, dto: CreateCommentDto) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, deletedAt: null },
    });
    assertTenantAccess(actor, ticket);
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }
    if (dto.isInternal && !isStaff) {
      throw new ForbiddenException('Internal notes require STAFF or higher');
    }

    const now = new Date();
    const setFirstReply =
      isStaff &&
      ticket.createdById !== actor.sub &&
      !ticket.firstReplyAt &&
      !dto.isInternal;

    const result = await this.prisma.$transaction(async (tx) => {
      const comment = await tx.ticketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: actor.sub,
          body: dto.body,
          isInternal: dto.isInternal ?? false,
        },
        include: { author: { select: USER_SELECT } },
      });
      if (setFirstReply) {
        await tx.ticket.update({
          where: { id: ticket.id },
          data: { firstReplyAt: now },
        });
      }
      await tx.ticketEvent.create({
        data: {
          ticketId: ticket.id,
          actorId: actor.sub,
          type: 'COMMENTED',
          meta: { commentId: comment.id, isInternal: comment.isInternal },
        },
      });
      // Notify author (non-internal only) and assignee.
      const notify = new Set<string>();
      if (!dto.isInternal && ticket.createdById !== actor.sub) {
        notify.add(ticket.createdById);
      }
      if (ticket.assignedToId && ticket.assignedToId !== actor.sub) {
        notify.add(ticket.assignedToId);
      }
      if (notify.size > 0) {
        await tx.notification.createMany({
          data: [...notify].map((userId) => ({
            userId,
            type: NotificationType.TICKET_COMMENT,
            title: `New comment on ${ticket.ref}`,
            body: dto.body.slice(0, 140),
            link: `/tickets/${ticket.id}`,
          })),
        });
      }
      return comment;
    });
    return result;
  }

  async deleteComment(actor: AuthUser, ticketId: string, commentId: string) {
    const { ticket, comment } = await this.loadComment(
      actor,
      ticketId,
      commentId,
    );
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff && comment.authorId !== actor.sub) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.prisma.$transaction([
      this.prisma.ticketComment.update({
        where: { id: comment.id },
        data: { deletedAt: new Date() },
      }),
      this.prisma.ticketEvent.create({
        data: {
          ticketId: ticket.id,
          actorId: actor.sub,
          type: 'COMMENT_DELETED',
          meta: { commentId },
        },
      }),
    ]);
  }

  async restoreComment(actor: AuthUser, ticketId: string, commentId: string) {
    const { ticket, comment } = await this.loadComment(
      actor,
      ticketId,
      commentId,
      true,
    );
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (!isStaff && comment.authorId !== actor.sub) {
      throw new ForbiddenException('You can only restore your own comments');
    }
    const restored = await this.prisma.ticketComment.update({
      where: { id: comment.id },
      data: { deletedAt: null },
      include: { author: { select: USER_SELECT } },
    });
    await this.prisma.ticketEvent.create({
      data: {
        ticketId: ticket.id,
        actorId: actor.sub,
        type: 'COMMENT_RESTORED',
        meta: { commentId },
      },
    });
    return restored;
  }

  // ---------------------------------------------------------------- rating

  async rate(actor: AuthUser, ticketId: string, dto: RateTicketDto) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, deletedAt: null },
    });
    assertTenantAccess(actor, ticket);
    if (ticket.createdById !== actor.sub) {
      throw new ForbiddenException('Only the ticket author can rate it');
    }
    if (
      ticket.status !== TicketStatus.RESOLVED &&
      ticket.status !== TicketStatus.CLOSED
    ) {
      throw new BadRequestException(
        'Rating is only allowed once the ticket is RESOLVED or CLOSED',
      );
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const t = await tx.ticket.update({
        where: { id: ticket.id },
        data: { rating: dto.rating, ratingComment: dto.comment ?? null },
      });
      await tx.ticketEvent.create({
        data: {
          ticketId: ticket.id,
          actorId: actor.sub,
          type: 'RATED',
          fromValue: ticket.rating?.toString() ?? null,
          toValue: String(dto.rating),
          meta: { comment: dto.comment ?? null },
        },
      });
      if (ticket.assignedToId) {
        await tx.notification.create({
          data: {
            userId: ticket.assignedToId,
            type: NotificationType.TICKET_STATUS,
            title: `Ticket ${ticket.ref} rated ${dto.rating}/5`,
            link: `/tickets/${ticket.id}`,
          },
        });
      }
      return t;
    });
    return updated;
  }

  // ------------------------------------------------------------- assignees

  /**
   * The assignee picker for the desk. `GET /users` stays ADMIN-only because it is
   * the user-management surface, so triage gets a narrower read here: active desk
   * members of the caller's own institution, and only the fields a picker renders.
   */
  async assignees(actor: AuthUser) {
    return this.prisma.user.findMany({
      where: {
        ...tenantWhere(actor),
        isActive: true,
        deletedAt: null,
        role: { in: [Role.STAFF, Role.ADMIN] },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        avatarUrl: true,
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: 200,
    });
  }

  // --------------------------------------------------------------- metrics

  async metrics(actor: AuthUser) {
    await this.evaluateSlaBreaches(actor);
    const where: Prisma.TicketWhereInput = {
      ...tenantWhere(actor),
      deletedAt: null,
    };

    const [
      total,
      byStatus,
      byPriority,
      byCategory,
      slaBreached,
      unassigned,
      resolutionRows,
      firstReplyRows,
      ratingRows,
      trendRows,
      categories,
    ] = await Promise.all([
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.ticket.groupBy({
        by: ['priority'],
        where,
        _count: { _all: true },
      }),
      this.prisma.ticket.groupBy({
        by: ['categoryId'],
        where,
        _count: { _all: true },
      }),
      this.prisma.ticket.count({ where: { ...where, slaBreached: true } }),
      this.prisma.ticket.count({ where: { ...where, assignedToId: null } }),
      this.prisma.ticket.findMany({
        where: { ...where, resolvedAt: { not: null } },
        select: { createdAt: true, resolvedAt: true },
      }),
      this.prisma.ticket.findMany({
        where: { ...where, firstReplyAt: { not: null } },
        select: { createdAt: true, firstReplyAt: true },
      }),
      this.prisma.ticket.findMany({
        where: { ...where, rating: { not: null } },
        select: { rating: true },
      }),
      this.prisma.ticket.findMany({
        where: {
          ...where,
          OR: [
            { createdAt: { gte: daysAgo(13) } },
            { resolvedAt: { gte: daysAgo(13) } },
          ],
        },
        select: { createdAt: true, resolvedAt: true },
      }),
      this.prisma.category.findMany({
        where: tenantWhere(actor),
        select: { id: true, name: true },
      }),
    ]);

    const statusCount = (s: TicketStatus) =>
      byStatus.find((r) => r.status === s)?._count._all ?? 0;
    const categoryName = new Map(categories.map((c) => [c.id, c.name]));

    return {
      total,
      open: statusCount(TicketStatus.OPEN),
      inProgress: statusCount(TicketStatus.IN_PROGRESS),
      pendingStudent: statusCount(TicketStatus.PENDING_STUDENT),
      resolved: statusCount(TicketStatus.RESOLVED),
      closed: statusCount(TicketStatus.CLOSED),
      slaBreached,
      unassigned,
      avgResolutionHours: avgHours(
        resolutionRows.map((r) => [r.createdAt, r.resolvedAt] as [Date, Date]),
      ),
      avgFirstReplyHours: avgHours(
        firstReplyRows.map(
          (r) => [r.createdAt, r.firstReplyAt] as [Date, Date],
        ),
      ),
      avgRating: average(
        ratingRows.map((r) => r.rating).filter((r): r is number => r !== null),
      ),
      byCategory: byCategory
        .map((r) => ({
          categoryId: r.categoryId,
          name: categoryName.get(r.categoryId) ?? 'Unknown',
          count: r._count._all,
        }))
        .sort((a, b) => b.count - a.count),
      byPriority: byPriority.map((r) => ({
        priority: r.priority,
        count: r._count._all,
      })),
      trend: buildTrend(trendRows, new Date(), 14),
    };
  }

  // ------------------------------------------------------------------- SLA

  /**
   * Lazy SLA evaluation on read: marks overdue non-terminal tickets as
   * breached for the caller's tenant (all tenants for SUPER_ADMIN).
   */
  async evaluateSlaBreaches(actor: AuthUser): Promise<number> {
    const { count } = await this.prisma.ticket.updateMany({
      where: {
        ...tenantWhere(actor),
        deletedAt: null,
        slaBreached: false,
        dueAt: { lt: new Date() },
        status: { notIn: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
      },
      data: { slaBreached: true },
    });
    return count;
  }

  /**
   * Platform-wide sweep (cron via POST /internal/sla-sweep). Marks breaches
   * and notifies assignees (or the author when unassigned).
   */
  async slaSweep(): Promise<{ marked: number; notified: number }> {
    const now = new Date();
    const overdue = await this.prisma.ticket.findMany({
      where: {
        deletedAt: null,
        slaBreached: false,
        dueAt: { lt: now },
        status: { notIn: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
      },
      select: {
        id: true,
        ref: true,
        title: true,
        assignedToId: true,
        createdById: true,
      },
    });
    if (overdue.length === 0) return { marked: 0, notified: 0 };

    const { count } = await this.prisma.ticket.updateMany({
      where: { id: { in: overdue.map((t) => t.id) } },
      data: { slaBreached: true },
    });
    const notifications = overdue.map((t) => ({
      userId: t.assignedToId ?? t.createdById,
      type: NotificationType.TICKET_SLA,
      title: `SLA breached on ${t.ref}`,
      body: t.title,
      link: `/tickets/${t.id}`,
    }));
    await this.prisma.notification.createMany({ data: notifications });
    this.logger.log(`SLA sweep marked ${count} ticket(s) as breached`);
    return { marked: count, notified: notifications.length };
  }

  // --------------------------------------------------------------- helpers

  private assertTransition(
    actor: AuthUser,
    ticket: Ticket,
    to: TicketStatus,
  ): void {
    const isStaff = ROLE_LEVEL[actor.role] >= ROLE_LEVEL.STAFF;
    if (to === TicketStatus.OPEN && ticket.status === TicketStatus.RESOLVED) {
      // Reopen: author only, within 7 days of resolution.
      if (ticket.createdById !== actor.sub && !isSuperAdmin(actor)) {
        throw new ForbiddenException('Only the ticket author can reopen it');
      }
      if (!canReopen(ticket.resolvedAt, new Date())) {
        throw new BadRequestException(
          'Reopen window (7 days after resolution) has passed',
        );
      }
      return;
    }
    if (!isStaff) {
      throw new ForbiddenException('Students may only reopen resolved tickets');
    }
    if (!isAllowedTransition(ticket.status, to)) {
      throw new BadRequestException(
        `Transition ${ticket.status} → ${to} is not allowed`,
      );
    }
  }

  private assertStudentMayEdit(ticket: Ticket, dto: UpdateTicketDto): void {
    const allowedKeys = Object.keys(dto).filter(
      (k) => dto[k as keyof UpdateTicketDto] !== undefined,
    );
    for (const key of allowedKeys) {
      if (key === 'status') {
        if (
          dto.status !== TicketStatus.OPEN ||
          ticket.status !== TicketStatus.RESOLVED
        ) {
          throw new ForbiddenException(
            'Students may only reopen a RESOLVED ticket',
          );
        }
      } else if (key === 'title' || key === 'description') {
        if (ticket.status !== TicketStatus.OPEN) {
          throw new ForbiddenException(
            'Students may only edit tickets while OPEN',
          );
        }
      } else {
        throw new ForbiddenException(`Students cannot modify "${key}"`);
      }
    }
  }

  private async loadComment(
    actor: AuthUser,
    ticketId: string,
    commentId: string,
    includeDeleted = false,
  ) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, deletedAt: null },
    });
    assertTenantAccess(actor, ticket);
    if (actor.role === Role.STUDENT && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }
    const comment = await this.prisma.ticketComment.findFirst({
      where: {
        id: commentId,
        ticketId,
        ...(includeDeleted ? {} : { deletedAt: null }),
      },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return { ticket, comment };
  }
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}
