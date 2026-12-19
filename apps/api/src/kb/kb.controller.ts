import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { KbService } from './kb.service';
import {
  CreateKbArticleDto,
  QueryKbDto,
  UpdateKbArticleDto,
} from './dto/kb.dto';

@Controller('kb')
export class KbController {
  constructor(private readonly kbService: KbService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: QueryKbDto) {
    return this.kbService.findAll(user, query);
  }

  @Get(':slug')
  findBySlug(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    return this.kbService.findBySlug(user, slug);
  }

  @Roles(Role.STAFF)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateKbArticleDto) {
    return this.kbService.create(user, dto);
  }

  @Roles(Role.STAFF)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateKbArticleDto,
  ) {
    return this.kbService.update(user, id, dto);
  }

  @Roles(Role.STAFF)
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.kbService.softDelete(user, id);
  }

  @Roles(Role.STAFF)
  @Post(':id/restore')
  restore(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.kbService.restore(user, id);
  }
}
