import {
  Controller,
  Headers,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { safeEqual } from '../auth/token-utils';
import { TicketsService } from './tickets.service';

/**
 * Internal cron endpoint: POST /api/v1/internal/sla-sweep
 * Guarded by the X-Internal-Token header compared (constant-time) against the
 * INTERNAL_TOKEN env var. Cron example:
 *   * /10 * * * * curl -sf -X POST -H "X-Internal-Token: $INTERNAL_TOKEN" https://campusdesk.eu/api/v1/internal/sla-sweep
 */
@Public()
@Controller('internal')
export class InternalController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly configService: ConfigService,
  ) {}

  @Post('sla-sweep')
  @HttpCode(200)
  async slaSweep(
    @Headers('x-internal-token') token: string | undefined,
  ): Promise<{ marked: number; notified: number }> {
    const expected = this.configService.get<string>('INTERNAL_TOKEN');
    if (!expected || !token || !safeEqual(token, expected)) {
      throw new UnauthorizedException('Invalid internal token');
    }
    return this.ticketsService.slaSweep();
  }
}
