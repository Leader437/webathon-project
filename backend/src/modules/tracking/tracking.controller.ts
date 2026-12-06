import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { EmptyToUndefined } from '../../common/dto-helpers';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { notFound } from '../../common/errors';
import { DeliveryService } from '../delivery/delivery.service';
import { TrackingService } from './tracking.service';

class CheckInDto {
  @IsInt()
  cityId!: number;

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(1, 280)
  note?: string;

  /** Optional browser geolocation; stored with the check-in (must be inside Pakistan). */
  @IsOptional()
  @IsNumber()
  @Min(23)
  @Max(38)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(60)
  @Max(78)
  longitude?: number;
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

@Controller('trips')
export class CheckInsController {
  constructor(private readonly tracking: TrackingService) {}

  @Post(':id/check-ins')
  @Roles('CARRIER')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckInDto,
  ) {
    return this.tracking.checkIn(
      id,
      user,
      dto.cityId,
      dto.note,
      dto.latitude,
      dto.longitude,
    );
  }

  @Get(':id/check-ins')
  list(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tracking.listCheckIns(id, user);
  }
}

/** Public, token-guessing surface: 60 lookups per minute per client. */
@Throttle({ default: { limit: 60, ttl: 60_000 } })
@Controller('tracking')
export class TrackingController {
  constructor(
    private readonly tracking: TrackingService,
    private readonly delivery: DeliveryService,
  ) {}

  @Public()
  @Get(':token')
  view(@Param('token') token: string) {
    if (!TOKEN_RE.test(token)) throw notFound('Tracking link');
    return this.tracking.view(token);
  }

  @Public()
  @Get(':token/proof')
  async proof(
    @Param('token') token: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!TOKEN_RE.test(token)) throw notFound('Tracking link');
    const p = await this.delivery.proofByToken(token);
    res.set({
      'Content-Type': p.mimeType,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(p.bytes);
  }
}
