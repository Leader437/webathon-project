import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { IsString, Matches } from 'class-validator';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { DeliveryService, type UploadedPhoto } from './delivery.service';

class DeliverDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'otp must be 6 digits' })
  otp!: string;
}

const photoUpload = FileInterceptor('photo', {
  limits: { fileSize: 1024 * 1024, files: 1, fields: 5 },
});

@Controller('shipments')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Post(':id/deliver')
  @Roles('CARRIER')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(photoUpload)
  deliver(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeliverDto,
    @UploadedFile() photo: UploadedPhoto | undefined,
  ) {
    return this.delivery.deliver(id, user, dto.otp, photo);
  }

  @Post(':id/otp/regenerate')
  @Roles('SHIPPER')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  regenerateOtp(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.delivery.regenerateOtp(id, user);
  }

  @Get(':id/proof')
  async proof(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const p = await this.delivery.proofForParty(id, user);
    res.set({
      'Content-Type': p.mimeType,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(p.bytes);
  }
}
