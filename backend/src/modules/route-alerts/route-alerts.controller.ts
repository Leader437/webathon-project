import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateRouteAlertDto } from './route-alerts.dto';
import { RouteAlertsService } from './route-alerts.service';

@Controller('route-alerts')
export class RouteAlertsController {
  constructor(private readonly alerts: RouteAlertsService) {}

  @Get()
  @Roles('SHIPPER')
  mine(@CurrentUser() user: AuthUser) {
    return this.alerts.mine(user);
  }

  @Post()
  @Roles('SHIPPER')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRouteAlertDto) {
    return this.alerts.create(user, dto);
  }

  @Delete(':id')
  @Roles('SHIPPER')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.alerts.remove(id, user);
  }

  /** Loads waiting per route, for carriers deciding which trip to post. */
  @Get('demand')
  @Roles('CARRIER')
  demand() {
    return this.alerts.demand();
  }
}
