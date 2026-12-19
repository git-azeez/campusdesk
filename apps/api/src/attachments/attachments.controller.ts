import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { createReadStream, existsSync } from 'fs';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { AttachmentsService } from './attachments.service';
import { storageKeyPath } from './storage';

@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  /** Streams a stored file after tenant + permission checks. */
  @Get(':id')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const attachment = await this.attachmentsService.getForDownload(user, id);
    const path = storageKeyPath(attachment.storageKey);
    if (!existsSync(path)) {
      throw new NotFoundException('File is missing from storage');
    }
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(attachment.filename)}"`,
    );
    res.setHeader('Content-Length', attachment.sizeBytes);
    return new StreamableFile(createReadStream(path));
  }
}
