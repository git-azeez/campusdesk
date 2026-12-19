import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { InstitutionsService } from './institutions.service';
import { UpdateInstitutionDto } from './dto/update-institution.dto';

@Roles(Role.ADMIN)
@Controller('institution')
export class InstitutionsController {
  constructor(private readonly institutionsService: InstitutionsService) {}

  @Get()
  findOne(@CurrentUser() user: AuthUser) {
    return this.institutionsService.findForUser(user);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateInstitutionDto) {
    return this.institutionsService.updateForUser(user, dto);
  }
}
