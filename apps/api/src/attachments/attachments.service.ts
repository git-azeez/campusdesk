import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, ROLE_LEVEL } from '../common/interfaces/auth-user.interface';
import { assertTenantAccess } from '../common/utils/tenant';
import { ALLOWED_MIME_TYPES, maxUploadBytes } from './storage';

export interface UploadResult {
  id: string;
  ticketId: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  createdAt: Date;
}

@Injectable()
export class AttachmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordUpload(
    actor: AuthUser,
    ticketId: string,
    file: {
      originalname: string;
      mimetype: string;
      size: number;
      filename: string;
    },
  ): Promise<UploadResult> {
    if (!actor.institutionId) {
      throw new BadRequestException('No institution context');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        `File type ${file.mimetype} is not allowed. Allowed: pdf, png, jpg, jpeg, webp, doc, docx, txt, csv`,
      );
    }
    if (file.size > maxUploadBytes()) {
      throw new BadRequestException('File exceeds the size limit');
    }
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, deletedAt: null },
      select: { id: true, institutionId: true, createdById: true },
    });
    assertTenantAccess(actor, ticket);
    if (actor.role === 'STUDENT' && ticket.createdById !== actor.sub) {
      throw new NotFoundException('Ticket not found');
    }
    return this.prisma.attachment.create({
      data: {
        ticketId: ticket.id,
        institutionId: ticket.institutionId,
        filename: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey: file.filename,
        uploadedById: actor.sub,
      } as Prisma.AttachmentUncheckedCreateInput,
    });
  }

  /**
   * Loads an attachment after a tenant + permission check. Students may only
   * fetch files belonging to their own tickets.
   */
  async getForDownload(actor: AuthUser, id: string) {
    const attachment = await this.prisma.attachment.findFirst({
      where: { id, deletedAt: null },
      include: {
        ticket: {
          select: { id: true, institutionId: true, createdById: true },
        },
      },
    });
    assertTenantAccess(actor, attachment);
    if (
      ROLE_LEVEL[actor.role] < ROLE_LEVEL.STAFF &&
      attachment.ticket &&
      attachment.ticket.createdById !== actor.sub
    ) {
      throw new NotFoundException('Attachment not found');
    }
    return attachment;
  }
}
