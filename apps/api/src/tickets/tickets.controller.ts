import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { AttachmentsService } from '../attachments/attachments.service';
import {
  ALLOWED_MIME_TYPES,
  maxUploadBytes,
  randomFilename,
  uploadDir,
} from '../attachments/storage';
import { TicketsService } from './tickets.service';
import {
  CreateCommentDto,
  CreateTicketDto,
  QueryTicketsDto,
  RateTicketDto,
  UpdateTicketDto,
} from './dto/ticket.dto';

@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  @Roles(Role.STAFF)
  @Get('metrics')
  metrics(@CurrentUser() user: AuthUser) {
    return this.ticketsService.metrics(user);
  }

  // Declared before ':id' so it is not swallowed by the parameterised route.
  @Roles(Role.STAFF)
  @Get('assignees')
  assignees(@CurrentUser() user: AuthUser) {
    return this.ticketsService.assignees(user);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: QueryTicketsDto) {
    return this.ticketsService.findAll(user, query);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.ticketsService.create(user, dto);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ticketsService.findOne(user, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateTicketDto,
  ) {
    return this.ticketsService.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.ticketsService.softDelete(user, id);
  }

  @Post(':id/restore')
  restore(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ticketsService.restore(user, id);
  }

  @Post(':id/comments')
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.ticketsService.addComment(user, id, dto);
  }

  @Delete(':id/comments/:commentId')
  @HttpCode(204)
  async deleteComment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ): Promise<void> {
    await this.ticketsService.deleteComment(user, id, commentId);
  }

  @Post(':id/comments/:commentId/restore')
  restoreComment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ) {
    return this.ticketsService.restoreComment(user, id, commentId);
  }

  @Post(':id/rate')
  rate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RateTicketDto,
  ) {
    return this.ticketsService.rate(user, id, dto);
  }

  @Post(':id/attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      // diskStorage — a 1 GB VM cannot afford memory buffering.
      storage: diskStorage({
        destination: (_req, _file, cb) => cb(null, uploadDir()),
        filename: (_req, file, cb) =>
          cb(null, randomFilename(file.originalname)),
      }),
      limits: { fileSize: maxUploadBytes() },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
          cb(
            new BadRequestException(
              `File type ${file.mimetype} is not allowed. Allowed: pdf, png, jpg, jpeg, webp, doc, docx, txt, csv`,
            ),
            false,
          );
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Multipart field "file" is required');
    }
    return this.attachmentsService.recordUpload(user, id, {
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      filename: file.filename,
    });
  }
}
