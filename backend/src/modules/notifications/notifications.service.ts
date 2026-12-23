import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { notFound } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';

export type NotificationKind =
  | 'OTP_LOCKED'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'BOOKING_REQUESTED'
  | 'BOOKING_ACCEPTED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CANCELLED'
  | 'BOOKING_EXPIRED'
  | 'SHIPMENT_PICKED_UP'
  | 'SHIPMENT_IN_TRANSIT'
  | 'SHIPMENT_CHECK_IN'
  | 'SHIPMENT_DELIVERED'
  | 'FREIGHT_RECEIVED'
  | 'TRIP_CLOSED'
  | 'TRIP_OVERDUE'
  | 'ROUTE_MATCH'
  | 'REVIEW_RECEIVED'
  | 'VERIFICATION_APPROVED'
  | 'VERIFICATION_REJECTED'
  | 'TICKET_ANSWERED';

export interface NotificationInput {
  userId: string;
  shipmentId?: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  /** In-app path the alert opens. */
  link?: string | null;
}

const toRow = (input: NotificationInput) => ({
  userId: input.userId,
  shipmentId: input.shipmentId ?? null,
  kind: input.kind,
  title: input.title.slice(0, 120),
  body: input.body.slice(0, 300),
  link: input.link ?? null,
});

const LIST_LIMIT = 30;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Writes one alert. Pass `db` to write inside an existing transaction. */
  create(
    input: NotificationInput,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    return db.notification.create({
      data: toRow(input),
      select: { id: true },
    });
  }

  /** Writes several alerts in one statement. */
  async createMany(
    inputs: NotificationInput[],
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<void> {
    if (inputs.length === 0) return;
    await db.notification.createMany({ data: inputs.map(toRow) });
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
          link: true,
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
        link: n.link,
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
