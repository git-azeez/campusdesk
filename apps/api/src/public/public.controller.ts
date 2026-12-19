import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { PublicService } from './public.service';
import { CreateContactDto } from './dto/contact.dto';

@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  /** Form-spam defence: very tight limit on the contact endpoint. */
  @Throttle({ default: { limit: 3, ttl: 600_000 } })
  @Post('contact')
  createContact(@Body() dto: CreateContactDto) {
    return this.publicService.createContact(dto);
  }

  @Get('stats')
  stats() {
    return this.publicService.stats();
  }
}
