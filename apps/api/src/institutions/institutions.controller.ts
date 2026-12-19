import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { InstitutionsService } from './institutions.service';
import { UpdateInstitutionDto } from './dto/update-institution.dto';

@Controller('institution')
export class InstitutionsController {
  constructor(private readonly institutionsService: InstitutionsService) {}

  // Any authenticated role may read its own institution's branding — the portal
  // chrome renders the logo and brand colour for students and desk staff too.
  // The service scopes the read to the caller's tenant and projects the fields.
  @Get()
  findOne(@CurrentUser() user: AuthUser) {
    return this.institutionsService.findForUser(user);
  }

  @Roles(Role.ADMIN)
  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateInstitutionDto) {
    return this.institutionsService.updateForUser(user, dto);
  }
}
