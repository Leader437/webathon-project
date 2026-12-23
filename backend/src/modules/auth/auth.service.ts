import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { CookieOptions } from 'express';
import { config } from '../../config/env';
import { AppException } from '../../common/errors';
import { toUser } from '../../common/mappers';
import { normalizePhone } from '../../common/utils/phone';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { LoginLock } from './login-lock';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
// Used when the phone is unknown so login timing does not reveal registered numbers.
const DUMMY_HASH =
  '$2b$12$7a0Wr1qeKOu7D64.RGieJOi290S3Ziki7YFg.VCLsx5cjs5yMlXE6';

export function authCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config().isProd,
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
}

@Injectable()
export class AuthService {
  private readonly lock = new LoginLock();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  cookieOptions(): CookieOptions {
    return authCookieOptions();
  }

  async register(dto: RegisterDto) {
    const phone = normalizePhone(dto.phone);
    const exists = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    if (exists) throw this.duplicatePhone();

    const passwordHash = await bcrypt.hash(dto.password, config().bcryptRounds);
    try {
      const user = await this.prisma.user.create({
        data: {
          role: dto.role,
          fullName: dto.fullName,
          phone,
          passwordHash,
          businessName: dto.businessName ?? null,
        },
      });
      return { user: toUser(user), token: await this.sign(user.id) };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw this.duplicatePhone();
      throw e;
    }
  }

  async login(dto: LoginDto) {
    const phone = normalizePhone(dto.phone);
    this.lock.assertOpen(phone);
    const user = await this.prisma.user.findUnique({ where: { phone } });
    const ok = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !ok || !user.isActive) {
      this.lock.fail(phone);
      throw new AppException(
        'INVALID_CREDENTIALS',
        'Phone number or password is incorrect.',
      );
    }
    this.lock.clear(phone);
    return { user: toUser(user), token: await this.sign(user.id) };
  }

  /** Lifts the wrong-password lock, after a successful password reset. */
  unlock(phone: string): void {
    this.lock.clear(phone);
  }

  private sign(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId });
  }

  private duplicatePhone() {
    return new AppException(
      'ALREADY_EXISTS',
      'An account with this phone number already exists.',
      {
        fields: { phone: ['is already registered'] },
      },
    );
  }
}
