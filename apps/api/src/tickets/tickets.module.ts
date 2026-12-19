import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module';
import { InternalController } from './internal.controller';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';

@Module({
  imports: [AttachmentsModule],
  controllers: [TicketsController, InternalController],
  providers: [TicketsService],
  exports: [TicketsService],
})
export class TicketsModule {}
