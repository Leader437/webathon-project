import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { IsIn, IsOptional } from 'class-validator';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PageQuery } from '../admin/admin.dto';
import { PasswordResetService } from './password-reset.service';

export class AdminPasswordResetsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['waiting', 'all'])
  status?: 'waiting' | 'all';
}

@Controller('admin/password-resets')
@Roles('ADMIN')
export class AdminPasswordResetsController {
  constructor(private readonly resets: PasswordResetService) {}

  @Get()
  list(@Query() q: AdminPasswordResetsQuery) {
    return this.resets.adminList(q);
  }

  /** The link is shown once, to be sent to the registered number by WhatsApp. */
  @Post(':id/issue')
  @HttpCode(200)
  issue(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.resets.issue(id, admin);
  }
}
