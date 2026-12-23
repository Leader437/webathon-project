import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ShipmentStatus } from '@prisma/client';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { parseEnumList } from '../../common/validation';
import { StatusQuery } from '../trips/dto/trip.dto';
import {
  CreateShipmentDto,
  DirectBookingDto,
  FreightReceivedDto,
  ReasonDto,
} from './dto/shipment.dto';
import { ShipmentsService } from './shipments.service';

@Controller('shipments')
export class ShipmentsController {
  constructor(private readonly shipments: ShipmentsService) {}

  @Post()
  @Roles('SHIPPER')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateShipmentDto) {
    return this.shipments.create(user, dto);
  }

  @Get('mine')
  @Roles('SHIPPER')
  mine(@CurrentUser() user: AuthUser, @Query() q: StatusQuery) {
    return this.shipments.mine(
      user,
      parseEnumList(q.status, Object.values(ShipmentStatus), 'status'),
    );
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.shipments.view(id, user);
  }

  @Get(':id/events')
  events(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.shipments.events(id, user);
  }

  @Post(':id/accept')
  @Roles('CARRIER')
  @HttpCode(200)
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.shipments.accept(id, user);
  }

  @Post(':id/reject')
  @Roles('CARRIER')
  @HttpCode(200)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.shipments.reject(id, user, dto.reason);
  }

  /** Shipper: before pickup. Carrier: one accepted booking, with a reason. */
  @Post(':id/cancel')
  @Roles('SHIPPER', 'CARRIER')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return user.role === 'CARRIER'
      ? this.shipments.cancelByCarrier(id, user, dto.reason)
      : this.shipments.cancel(id, user, dto.reason);
  }

  /** Carrier records (or un-records) that the shipper paid the freight. */
  @Post(':id/freight-received')
  @Roles('CARRIER')
  @HttpCode(200)
  freightReceived(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FreightReceivedDto,
  ) {
    return this.shipments.setFreightReceived(id, user, dto.received);
  }

  @Post(':id/pickup')
  @Roles('CARRIER')
  @HttpCode(200)
  pickup(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.shipments.pickup(id, user);
  }

  @Post(':id/in-transit')
  @Roles('CARRIER')
  @HttpCode(200)
  inTransit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.shipments.inTransit(id, user);
  }
}

@Controller('trips')
export class DirectBookingsController {
  constructor(private readonly shipments: ShipmentsService) {}

  /** Carrier books space on their own open trip for an off-platform customer. */
  @Post(':id/bookings')
  @Roles('CARRIER')
  createDirect(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DirectBookingDto,
  ) {
    return this.shipments.createDirect(id, user, dto);
  }
}
