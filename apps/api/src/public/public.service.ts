import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '../mailer/mailer.service';
import { avgHours, average } from '../tickets/ticket-utils';
import { CreateContactDto } from './dto/contact.dto';

@Injectable()
export class PublicService {
  private readonly logger = new Logger(PublicService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  /** Honeypot-aware contact form. Always answers 201 { id }. */
  async createContact(dto: CreateContactDto): Promise<{ id: string }> {
    if (dto.website) {
      // Spam bot caught in the honeypot — pretend success, store nothing.
      this.logger.log(`Honeypot hit from ${dto.email}; lead discarded`);
      return { id: 'ignored' };
    }
    const lead = await this.prisma.contactLead.create({
      data: {
        name: dto.name,
        email: dto.email,
        institutionName: dto.institutionName,
        role: dto.role,
        message: dto.message,
      },
    });
    void this.mailer.send({
      to: dto.email,
      subject: 'We received your message — CampusDesk',
      text: `Hi ${dto.name},\n\nThanks for reaching out about CampusDesk. Our team will reply to you shortly.\n\n— The CampusDesk team`,
    });
    return { id: lead.id };
  }

  /** Aggregated, non-identifying platform stats. */
  async stats() {
    const [institutions, ticketsResolved, resolutionRows, ratingRows] =
      await this.prisma.$transaction([
        this.prisma.institution.count({ where: { isActive: true } }),
        this.prisma.ticket.count({
          where: { status: { in: ['RESOLVED', 'CLOSED'] }, deletedAt: null },
        }),
        this.prisma.ticket.findMany({
          where: { resolvedAt: { not: null }, deletedAt: null },
          select: { createdAt: true, resolvedAt: true },
          take: 10000,
        }),
        this.prisma.ticket.findMany({
          where: { rating: { not: null }, deletedAt: null },
          select: { rating: true },
          take: 10000,
        }),
      ]);
    return {
      institutions,
      ticketsResolved,
      avgResolutionHours: avgHours(
        resolutionRows.map((r) => [r.createdAt, r.resolvedAt] as [Date, Date]),
      ),
      satisfaction: average(
        ratingRows.map((r) => r.rating).filter((r): r is number => r !== null),
      ),
    };
  }
}
