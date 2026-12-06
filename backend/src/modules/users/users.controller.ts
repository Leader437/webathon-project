import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Res,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { config } from '../../config/env';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ACCESS_COOKIE } from '../../common/guards/jwt-auth.guard';
import { authCookieOptions } from '../auth/auth.service';
import { ChangePasswordDto, UpdateProfileDto } from './users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  /** 204; signs out every other session and re-issues this session's cookie. */
  @Patch('me/password')
  @HttpCode(204)
  @Throttle({ default: { limit: () => config().authRateLimit, ttl: 60_000 } })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.users.changePassword(user.id, dto);
    const token = await this.jwt.signAsync({ sub: user.id });
    res.cookie(ACCESS_COOKIE, token, authCookieOptions());
  }

  @Get(':id/profile')
  profile(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.profile(id);
  }
}
