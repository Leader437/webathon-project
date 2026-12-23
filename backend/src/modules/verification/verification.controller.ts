import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsOptional } from 'class-validator';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { sendPrivateImage } from '../../common/utils/uploads';
import { PageQuery, ReasonDto } from '../admin/admin.dto';
import type { UploadedPhoto } from '../delivery/delivery.service';
import { PaperKind, VerificationService } from './verification.service';

export class AdminVerificationsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED'])
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
}

/** Carrier side: send CNIC and vehicle papers, see the result. */
@Controller('verification')
@Roles('CARRIER')
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Get()
  status(@CurrentUser() user: AuthUser) {
    return this.verification.status(user.id);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'cnic', maxCount: 1 },
        { name: 'vehicle', maxCount: 1 },
      ],
      { limits: { fileSize: 1024 * 1024, files: 2, fields: 0 } },
    ),
  )
  submit(
    @CurrentUser() user: AuthUser,
    @UploadedFiles()
    files: { cnic?: UploadedPhoto[]; vehicle?: UploadedPhoto[] } | undefined,
  ) {
    return this.verification.submit(
      user.id,
      files?.cnic?.[0],
      files?.vehicle?.[0],
    );
  }
}

/** Admin side: the review queue. Papers are served to admins only. */
@Controller('admin/verifications')
@Roles('ADMIN')
export class AdminVerificationsController {
  constructor(private readonly verification: VerificationService) {}

  @Get()
  list(@Query() q: AdminVerificationsQuery) {
    return this.verification.adminList(q);
  }

  @Get(':id/papers/:kind')
  async paper(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind', new ParseEnumPipe(PaperKind)) kind: PaperKind,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    return sendPrivateImage(res, await this.verification.paper(id, kind));
  }

  @Post(':id/approve')
  @HttpCode(200)
  approve(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.verification.approve(id, admin);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.verification.reject(id, admin, dto.reason);
  }
}
