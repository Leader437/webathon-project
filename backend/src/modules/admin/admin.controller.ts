import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  AdminAuditQuery,
  AdminShipmentsQuery,
  AdminTripsQuery,
  AdminUsersQuery,
  OverviewQuery,
  ReasonDto,
  SetUserStatusDto,
} from './admin.dto';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminService } from './admin.service';

/** Master admin panel. Every route requires an ADMIN session (class-level @Roles). */
@Controller('admin')
@Roles('ADMIN')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly analytics: AdminAnalyticsService,
  ) {}

  @Get('overview')
  overview(@Query() q: OverviewQuery) {
    return this.analytics.overview(q.days ?? 30);
  }

  // users
  @Get('users')
  users(@Query() q: AdminUsersQuery) {
    return this.admin.listUsers(q);
  }

  @Get('users/:id')
  user(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.getUser(id);
  }

  @Patch('users/:id/status')
  setUserStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserStatusDto,
  ) {
    return this.admin.setUserStatus(id, admin, dto);
  }

  // trips
  @Get('trips')
  trips(@Query() q: AdminTripsQuery) {
    return this.admin.listTrips(q);
  }

  @Get('trips/:id')
  trip(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.getTrip(id);
  }

  @Post('trips/:id/cancel')
  @HttpCode(200)
  cancelTrip(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.cancelTrip(id, admin, dto.reason);
  }

  // shipments
  @Get('shipments')
  shipments(@Query() q: AdminShipmentsQuery) {
    return this.admin.listShipments(q);
  }

  @Get('shipments/:id')
  shipment(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.getShipment(id);
  }

  @Post('shipments/:id/cancel')
  @HttpCode(200)
  cancelShipment(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.cancelShipment(id, admin, dto.reason);
  }

  @Post('shipments/:id/otp/reset')
  @HttpCode(200)
  resetOtp(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.resetOtp(id, admin, dto.reason);
  }

  @Get('shipments/:id/proof')
  async proof(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const p = await this.admin.shipmentProof(id);
    res.set({
      'Content-Type': p.mimeType,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(p.bytes);
  }

  // audit
  @Get('audit')
  audit(@Query() q: AdminAuditQuery) {
    return this.admin.audit(q);
  }
}
