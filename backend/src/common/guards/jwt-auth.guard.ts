import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';
import { AppException } from '../errors';

export const ACCESS_COOKIE = 'access_token';

/** Global guard: verifies the httpOnly access cookie unless the route is @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = (req.cookies as Record<string, string> | undefined)?.[
      ACCESS_COOKIE
    ];
    if (!token) throw new AppException('UNAUTHENTICATED', 'Please log in.');

    let sub: string;
    let iat = 0;
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; iat?: number }>(
        token,
      );
      sub = payload.sub;
      iat = payload.iat ?? 0;
    } catch {
      throw new AppException(
        'UNAUTHENTICATED',
        'Your session has expired. Please log in again.',
      );
    }
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, role: true, isActive: true, passwordChangedAt: true },
    });
    if (!user || !user.isActive)
      throw new AppException('UNAUTHENTICATED', 'Please log in.');
    // Password changed after this token was issued → this session is revoked.
    if (
      user.passwordChangedAt &&
      iat < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      throw new AppException(
        'UNAUTHENTICATED',
        'Your password was changed. Please log in again.',
      );
    }
    req.user = { id: user.id, role: user.role };
    return true;
  }
}
