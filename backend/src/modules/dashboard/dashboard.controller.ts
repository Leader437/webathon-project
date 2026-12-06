import { Controller, Get } from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('carrier')
  @Roles('CARRIER')
  carrier(@CurrentUser() user: AuthUser) {
    return this.dashboard.carrier(user);
  }

  @Get('shipper')
  @Roles('SHIPPER')
  shipper(@CurrentUser() user: AuthUser) {
    return this.dashboard.shipper(user);
  }
}
