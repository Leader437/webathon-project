import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ACCESS_COOKIE } from '../../common/guards/jwt-auth.guard';
import { config } from '../../config/env';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Public()
  @Throttle({ default: { limit: () => config().authRateLimit, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.auth.register(dto);
    res.cookie(ACCESS_COOKIE, token, this.auth.cookieOptions());
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: () => config().authRateLimit, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.auth.login(dto);
    res.cookie(ACCESS_COOKIE, token, this.auth.cookieOptions());
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    const opts = this.auth.cookieOptions();
    delete opts.maxAge; // clearCookie must not carry maxAge
    res.clearCookie(ACCESS_COOKIE, opts);
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return { user: await this.users.getPublicUser(user.id) };
  }
}
