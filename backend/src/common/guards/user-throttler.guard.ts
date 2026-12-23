import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { ACCESS_COOKIE } from './jwt-auth.guard';

/**
 * Counts requests per signed-in user, and per IP only for visitors. Behind the
 * Vercel proxy many people share one IP, so an IP-only limit would let a few busy
 * users lock everyone out. The cookie's signature is checked, so inventing cookies
 * does not buy extra requests.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  @Inject(JwtService)
  private readonly jwt!: JwtService;

  protected async getTracker(req: Request): Promise<string> {
    const token = (req.cookies as Record<string, string> | undefined)?.[
      ACCESS_COOKIE
    ];
    if (token) {
      try {
        const { sub } = await this.jwt.verifyAsync<{ sub: string }>(token);
        return `user:${sub}`;
      } catch {
        // Expired or forged: fall through to the IP.
      }
    }
    return `ip:${req.ip ?? 'unknown'}`;
  }
}
