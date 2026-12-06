import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UploadedPhoto } from '../delivery/delivery.service';
import {
  AdminDuesQuery,
  AdminPaymentsQuery,
  RejectPaymentDto,
  SubmitPaymentDto,
  VerifyPaymentDto,
} from './payments.dto';
import { PaymentsService } from './payments.service';

const screenshotUpload = FileInterceptor('screenshot', {
  limits: { fileSize: 1024 * 1024, files: 1, fields: 5 },
});

function sendImage(
  res: Response,
  img: { bytes: Buffer; mimeType: string },
): StreamableFile {
  res.set({
    'Content-Type': img.mimeType,
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  });
  return new StreamableFile(img.bytes);
}

/** Carrier side: what they owe the platform and the payments they sent. */
@Controller('payments')
@Roles('CARRIER')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.payments.summary(user);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(screenshotUpload)
  submit(
    @CurrentUser() user: AuthUser,
    @Body() dto: SubmitPaymentDto,
    @UploadedFile() file: UploadedPhoto | undefined,
  ) {
    return this.payments.submit(user, dto, file);
  }

  @Get(':id/screenshot')
  async screenshot(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendImage(res, await this.payments.screenshot(id, user));
  }
}

/** Admin side: dues per carrier and the payment review queue. */
@Controller('admin')
@Roles('ADMIN')
export class AdminPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('dues')
  dues(@Query() q: AdminDuesQuery) {
    return this.payments.adminDues(q);
  }

  @Get('payments')
  list(@Query() q: AdminPaymentsQuery) {
    return this.payments.adminList(q);
  }

  @Get('payments/:id/screenshot')
  async screenshot(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendImage(res, await this.payments.screenshot(id, user));
  }

  @Post('payments/:id/verify')
  @HttpCode(200)
  verify(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyPaymentDto,
  ) {
    return this.payments.verify(id, user, dto.note);
  }

  @Post('payments/:id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPaymentDto,
  ) {
    return this.payments.reject(id, user, dto.reason);
  }
}
