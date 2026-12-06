import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ShipmentStatus, TripStatus } from '@prisma/client';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { parseEnumList } from '../../common/validation';
import {
  CancelTripDto,
  CreateTripDto,
  StatusQuery,
  UpdateTripDto,
} from './dto/trip.dto';
import { TripsService } from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Post()
  @Roles('CARRIER')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTripDto) {
    return this.trips.create(user, dto);
  }

  @Get('mine')
  @Roles('CARRIER')
  mine(@CurrentUser() user: AuthUser, @Query() q: StatusQuery) {
    return this.trips.mine(
      user,
      parseEnumList(q.status, Object.values(TripStatus), 'status'),
    );
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.trips.get(id, user);
  }

  @Patch(':id')
  @Roles('CARRIER')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.trips.update(id, user, dto);
  }

  @Post(':id/start')
  @Roles('CARRIER')
  @HttpCode(200)
  start(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.trips.start(id, user);
  }

  @Post(':id/complete')
  @Roles('CARRIER')
  @HttpCode(200)
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.complete(id, user);
  }

  @Post(':id/cancel')
  @Roles('CARRIER')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelTripDto,
  ) {
    return this.trips.cancel(id, user, dto.reason);
  }

  @Get(':id/shipments')
  @Roles('CARRIER')
  shipments(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: StatusQuery,
  ) {
    return this.trips.shipments(
      id,
      user,
      parseEnumList(q.status, Object.values(ShipmentStatus), 'status'),
    );
  }
}
