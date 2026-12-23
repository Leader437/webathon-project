import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { AppException, invalidState, notFound } from '../../common/errors';
import { normalizePhone } from '../../common/utils/phone';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import type { PageQuery } from '../admin/admin.dto';
import { pageArgs, recordAdminAction } from '../admin/audit';
import { AuthService } from './auth.service';

export const RESET_LINK_HOURS = 24;
/** A request nobody answered in a week drops out of the queue. */
const REQUEST_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Password recovery without an SMS provider. The user asks; support sends a
 * one-time link by WhatsApp to the number on the account. Whoever holds the phone
 * gets the link, which is the same proof an SMS code would give.
 */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  /** Says nothing about whether the number is registered. */
  async request(phoneInput: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { phone: normalizePhone(phoneInput) },
      select: { id: true, role: true, isActive: true },
    });
    if (!user || !user.isActive || user.role === 'ADMIN') return;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const waiting = await tx.passwordReset.count({
        where: { userId: user.id, ...this.openWhere() },
      });
      if (waiting === 0)
        await tx.passwordReset.create({ data: { userId: user.id } });
    });
  }

  countWaiting(): Promise<number> {
    return this.prisma.passwordReset.count({ where: this.openWhere() });
  }

  /** Requests support still has to answer. */
  private openWhere(): Prisma.PasswordResetWhereInput {
    return {
      usedAt: null,
      issuedAt: null,
      createdAt: { gt: new Date(Date.now() - REQUEST_DAYS * DAY_MS) },
    };
  }

  async adminList(q: PageQuery & { status?: 'waiting' | 'all' }) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const digits = q.q?.replace(/\D/g, '').replace(/^(92|0)/, '') ?? '';
    const where: Prisma.PasswordResetWhereInput = {
      ...(q.status === 'all' ? {} : this.openWhere()),
      ...(q.q
        ? {
            user: {
              OR: [
                { fullName: { contains: q.q, mode: 'insensitive' } },
                ...(digits.length >= 3
                  ? [{ phone: { contains: digits } }]
                  : []),
              ],
            },
          }
        : {}),
    };
    const [rows, total, waitingCount] = await Promise.all([
      this.prisma.passwordReset.findMany({
        where,
        select: {
          id: true,
          createdAt: true,
          issuedAt: true,
          expiresAt: true,
          usedAt: true,
          issuedBy: { select: { id: true, fullName: true } },
          user: {
            select: {
              id: true,
              fullName: true,
              businessName: true,
              phone: true,
              role: true,
              isActive: true,
            },
          },
        },
        orderBy: { createdAt: q.status === 'all' ? 'desc' : 'asc' },
        skip,
        take,
      }),
      this.prisma.passwordReset.count({ where }),
      this.countWaiting(),
    ]);
    const now = new Date();
    return {
      items: rows.map((r) => ({
        id: r.id,
        status: r.usedAt
          ? 'USED'
          : !r.issuedAt
            ? 'WAITING'
            : r.expiresAt! > now
              ? 'SENT'
              : 'EXPIRED',
        createdAt: r.createdAt.toISOString(),
        issuedAt: r.issuedAt?.toISOString() ?? null,
        expiresAt: r.expiresAt?.toISOString() ?? null,
        usedAt: r.usedAt?.toISOString() ?? null,
        issuedBy: r.issuedBy,
        user: r.user,
      })),
      total,
      page,
      pageSize,
      waitingCount,
    };
  }

  /**
   * Creates the one-time link. It is returned once and never stored: only its
   * hash is. Issuing again replaces the earlier link.
   */
  async issue(id: string, admin: AuthUser) {
    const row = await this.prisma.passwordReset.findUnique({
      where: { id },
      select: {
        usedAt: true,
        user: { select: { id: true, phone: true, role: true, isActive: true } },
      },
    });
    if (!row) throw notFound('Request');
    if (!row.user.isActive || row.user.role === 'ADMIN')
      throw invalidState('This account cannot be recovered from the panel.');
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + RESET_LINK_HOURS * 60 * 60 * 1000);
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.passwordReset.updateMany({
        where: { id, usedAt: null },
        data: {
          tokenHash: sha256(token),
          issuedById: admin.id,
          issuedAt: new Date(),
          expiresAt,
        },
      });
      if (n.count === 0)
        throw invalidState('This request has already been used.');
      await recordAdminAction(
        tx,
        admin.id,
        'PASSWORD_RESET_ISSUED',
        'USER',
        row.user.id,
      );
    });
    return {
      phone: row.user.phone,
      // After "#", so the token never reaches a server log or a Referer header.
      link: `${config().publicAppUrl}/reset-password#${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** Uses the link once, signs out every session and lifts the login lock. */
  async reset(token: string, password: string): Promise<void> {
    const invalid = () =>
      new AppException(
        'VALIDATION_FAILED',
        'This link has expired or was already used. Ask for a new one.',
        { fields: { token: ['is invalid or expired'] } },
      );
    const tokenHash = sha256(token);
    const row = await this.prisma.passwordReset.findUnique({
      where: { tokenHash },
      select: { usedAt: true, expiresAt: true },
    });
    if (!row || row.usedAt || !row.expiresAt || row.expiresAt <= new Date())
      throw invalid();
    const passwordHash = await bcrypt.hash(password, config().bcryptRounds);
    const phone = await this.prisma.$transaction(async (tx) => {
      const n = await tx.passwordReset.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (n.count === 0) throw invalid();
      const { userId } = await tx.passwordReset.findUniqueOrThrow({
        where: { tokenHash },
        select: { userId: true },
      });
      // Any other link or request for this account is now pointless.
      await tx.passwordReset.deleteMany({ where: { userId, usedAt: null } });
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          // Whole seconds, because JWT `iat` has one-second resolution.
          passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
        },
        select: { phone: true },
      });
      return user.phone;
    });
    this.auth.unlock(phone);
  }
}
