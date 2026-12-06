import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { notFound } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';

export type NotificationKind =
  'OTP_LOCKED' | 'PAYMENT_VERIFIED' | 'PAYMENT_REJECTED';

const LIST_LIMIT = 30;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Writes one alert. Pass `db` to write inside an existing transaction. */
  create(
    input: {
      userId: string;
      shipmentId?: string | null;
      kind: NotificationKind;
      title: string;
      body: string;
    },
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    return db.notification.create({
      data: {
        userId: input.userId,
        shipmentId: input.shipmentId ?? null,
        kind: input.kind,
        title: input.title.slice(0, 120),
        body: input.body.slice(0, 300),
      },
      select: { id: true },
    });
  }

  async mine(user: AuthUser) {
    const [rows, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: LIST_LIMIT,
        select: {
          id: true,
          kind: true,
          title: true,
          body: true,
          shipmentId: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({
        where: { userId: user.id, readAt: null },
      }),
    ]);
    return {
      unreadCount,
      items: rows.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body,
        shipmentId: n.shipmentId,
        read: n.readAt !== null,
        createdAt: n.createdAt.toISOString(),
      })),
    };
  }

  async markRead(id: string, user: AuthUser) {
    const n = await this.prisma.notification.updateMany({
      where: { id, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    if (n.count === 0) {
      const exists = await this.prisma.notification.count({
        where: { id, userId: user.id },
      });
      if (!exists) throw notFound('Notification');
    }
    return this.mine(user);
  }

  async markAllRead(user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return this.mine(user);
  }
}
