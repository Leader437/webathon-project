import { Injectable } from '@nestjs/common';
import { Prisma, type TicketCategory, type TicketStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { forbidden, invalidState, notFound } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import type { PageQuery } from '../admin/admin.dto';
import { pageArgs, recordAdminAction } from '../admin/audit';
import { NotificationsService } from '../notifications/notifications.service';

const MAX_OPEN_TICKETS = 10;

const TICKET_INCLUDE = {
  shipment: { select: { id: true, referenceCode: true } },
} as const;
type TicketRow = Prisma.SupportTicketGetPayload<{
  include: typeof TICKET_INCLUDE;
}>;

const toTicket = (t: TicketRow) => ({
  id: t.id,
  category: t.category,
  message: t.message,
  status: t.status,
  reply: t.reply,
  answeredAt: t.answeredAt?.toISOString() ?? null,
  createdAt: t.createdAt.toISOString(),
  shipment: t.shipment,
});

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async mine(userId: string) {
    const rows = await this.prisma.supportTicket.findMany({
      where: { userId },
      include: TICKET_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map(toTicket);
  }

  async create(
    userId: string,
    dto: { category: TicketCategory; message: string; shipmentId?: string },
  ) {
    if (dto.shipmentId) {
      const s = await this.prisma.shipment.findUnique({
        where: { id: dto.shipmentId },
        select: { shipperId: true, trip: { select: { carrierId: true } } },
      });
      if (!s) throw notFound('Shipment');
      if (s.shipperId !== userId && s.trip.carrierId !== userId)
        throw forbidden('This is not your shipment.');
    }
    const open = await this.prisma.supportTicket.count({
      where: { userId, status: 'OPEN' },
    });
    if (open >= MAX_OPEN_TICKETS)
      throw invalidState(
        `You already have ${MAX_OPEN_TICKETS} open reports. Wait for a reply first.`,
      );
    const row = await this.prisma.supportTicket.create({
      data: {
        userId,
        category: dto.category,
        message: dto.message,
        shipmentId: dto.shipmentId ?? null,
      },
      include: TICKET_INCLUDE,
    });
    return toTicket(row);
  }

  async adminList(q: PageQuery & { status?: TicketStatus }) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const text = { contains: q.q ?? '', mode: 'insensitive' } as const;
    const digits = q.q?.replace(/\D/g, '').replace(/^(92|0)/, '') ?? '';
    const where: Prisma.SupportTicketWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              { message: text },
              { user: { fullName: text } },
              { shipment: { referenceCode: text } },
              ...(digits.length >= 3
                ? [{ user: { phone: { contains: digits } } }]
                : []),
            ],
          }
        : {}),
    };
    const [rows, total, openCount] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        include: {
          ...TICKET_INCLUDE,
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
          answeredBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: q.status === 'OPEN' ? 'asc' : 'desc' },
        skip,
        take,
      }),
      this.prisma.supportTicket.count({ where }),
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
    ]);
    return {
      items: rows.map((r) => ({
        ...toTicket(r),
        user: r.user,
        answeredBy: r.answeredBy,
      })),
      total,
      page,
      pageSize,
      openCount,
    };
  }

  /** One reply closes the ticket; the user can open a new one if it is not solved. */
  async resolve(id: string, admin: AuthUser, reply: string) {
    const t = await this.prisma.supportTicket.findUnique({
      where: { id },
      select: { userId: true, shipmentId: true },
    });
    if (!t) throw notFound('Report');
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.supportTicket.updateMany({
        where: { id, status: 'OPEN' },
        data: {
          status: 'RESOLVED',
          reply,
          answeredById: admin.id,
          answeredAt: new Date(),
        },
      });
      if (n.count === 0)
        throw invalidState('This report has already been answered.');
      await recordAdminAction(
        tx,
        admin.id,
        'TICKET_RESOLVED',
        'USER',
        t.userId,
        reply.slice(0, 300),
      );
      await this.notifications.create(
        {
          userId: t.userId,
          shipmentId: t.shipmentId,
          kind: 'TICKET_ANSWERED',
          title: 'Support answered your report',
          body: reply,
          link: '/app/support',
        },
        tx,
      );
    });
    const row = await this.prisma.supportTicket.findUniqueOrThrow({
      where: { id },
      include: TICKET_INCLUDE,
    });
    return toTicket(row);
  }
}
