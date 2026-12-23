import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { config } from '../../config/env';
import { AppException, notFound, validationFailed } from '../../common/errors';
import { TRUST_SELECT, toUser, trustOf } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';
import { ChangePasswordDto, UpdateProfileDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('User');
    return toUser(user);
  }

  async updateProfile(id: string, dto: UpdateProfileDto) {
    if (dto.homeCityId !== undefined && dto.homeCityId !== null) {
      const city = await this.prisma.city.findUnique({
        where: { id: dto.homeCityId },
        select: { id: true },
      });
      if (!city) throw validationFailed('homeCityId', 'Unknown city.');
    }
    if (dto.fullName !== undefined) {
      // The badge vouches for a name an admin compared with the CNIC.
      const current = await this.prisma.user.findUniqueOrThrow({
        where: { id },
        select: { fullName: true, verifiedAt: true },
      });
      if (current.verifiedAt && current.fullName !== dto.fullName)
        throw validationFailed(
          'fullName',
          'Your name is verified. Ask support to change it.',
        );
    }
    try {
      const user = await this.prisma.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
          ...(dto.businessName !== undefined
            ? { businessName: dto.businessName }
            : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
          ...(dto.homeCityId !== undefined
            ? { homeCityId: dto.homeCityId }
            : {}),
        },
      });
      return { user: toUser(user) };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new AppException(
          'ALREADY_EXISTS',
          'This email is already used by another account.',
          {
            fields: { email: ['is already in use'] },
          },
        );
      }
      throw e;
    }
  }

  /**
   * Verifies the current password, stores the new hash and stamps
   * password_changed_at so every previously issued token stops working.
   * Returns the timestamp; the caller re-issues a cookie for this session.
   */
  async changePassword(id: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    if (!user) throw notFound('User');
    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!ok)
      throw new AppException(
        'INVALID_CREDENTIALS',
        'Current password is incorrect.',
      );
    if (dto.currentPassword === dto.newPassword) {
      throw validationFailed(
        'newPassword',
        'New password must be different from the current one.',
      );
    }
    const passwordHash = await bcrypt.hash(
      dto.newPassword,
      config().bcryptRounds,
    );
    // Whole seconds, because JWT `iat` has one-second resolution.
    const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash, passwordChangedAt: changedAt },
    });
  }

  /** Public profile: no phone, email or other private data. */
  async profile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        role: true,
        businessName: true,
        createdAt: true,
        isActive: true,
        homeCity: { select: { name: true } },
        ...TRUST_SELECT,
      },
    });
    if (!user || !user.isActive || user.role === 'ADMIN')
      throw notFound('User');
    const completedCount =
      user.role === 'CARRIER'
        ? await this.prisma.trip.count({
            where: { carrierId: id, status: 'COMPLETED' },
          })
        : await this.prisma.shipment.count({
            where: { shipperId: id, status: 'DELIVERED' },
          });
    const reviews = await this.prisma.review.findMany({
      where: { subjectId: id },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        author: { select: { fullName: true, businessName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      businessName: user.businessName,
      completedCount,
      memberSince: user.createdAt.toISOString(),
      homeCity: user.homeCity?.name ?? null,
      ...trustOf(user),
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        author: r.author.businessName ?? r.author.fullName,
      })),
    };
  }
}
