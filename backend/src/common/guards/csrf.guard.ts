import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../errors';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Cookie-auth CSRF defence: every mutating request must carry the custom
 * header `X-Requested-With: wapsiload`, which a cross-site form cannot set.
 */
@Injectable()
export class CsrfHeaderGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (!MUTATING.has(req.method)) return true;
    if (req.get('x-requested-with') === 'wapsiload') return true;
    throw new AppException('FORBIDDEN', 'Missing X-Requested-With header.');
  }
}
