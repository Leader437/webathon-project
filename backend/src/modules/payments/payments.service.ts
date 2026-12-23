import { Injectable } from '@nestjs/common';
import { Prisma, type PaymentStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  forbidden,
  invalidState,
  notFound,
  validationFailed,
} from '../../common/errors';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { type Page, pageArgs, recordAdminAction } from '../admin/audit';
import { sniffImage, type UploadedPhoto } from '../delivery/delivery.service';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  AdminDuesQuery,
  AdminPaymentsQuery,
  SubmitPaymentDto,
} from './payments.dto';

const PAYMENT_SELECT = {
  id: true,
  amountPaisa: true,
  method: true,
  transactionRef: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
  sizeBytes: true,
} as const;

type PaymentRow = Prisma.CarrierPaymentGetPayload<{
  select: typeof PAYMENT_SELECT;
}>;

const toPayment = (p: PaymentRow) => ({
  id: p.id,
  amountPaisa: p.amountPaisa,
  method: p.method,
  transactionRef: p.transactionRef,
  status: p.status,
  reviewNote: p.reviewNote,
  reviewedAt: p.reviewedAt?.toISOString() ?? null,
  createdAt: p.createdAt.toISOString(),
});

const rupees = (paisa: number) =>
  `Rs ${new Intl.NumberFormat('en-PK').format(Math.round(paisa / 100))}`;

const contains = (q: string) => ({ contains: q, mode: 'insensitive' }) as const;

/** "0300 123" → "300123" so it matches the stored +92300123…; null without digits. */
function phoneFragment(q: string): string | null {
  const digits = q.replace(/\D/g, '');
  if (digits.length < 3) return null;
  return digits.replace(/^(92|0)/, '');
}

export interface Dues {
  owedPaisa: number;
  paidPaisa: number;
  pendingPaisa: number;
  balancePaisa: number;
  deliveredShipments: number;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Commission on the carrier's delivered loads, less verified payments. */
  async duesFor(carrierId: string): Promise<Dues> {
    const [owed, byStatus] = await Promise.all([
      this.prisma.shipment.aggregate({
        where: { status: 'DELIVERED', trip: { carrierId } },
        _sum: { commissionPaisa: true },
        _count: { _all: true },
      }),
      this.prisma.carrierPayment.groupBy({
        by: ['status'],
        where: { carrierId },
        _sum: { amountPaisa: true },
      }),
    ]);
    const sum = (s: PaymentStatus) =>
      byStatus.find((r) => r.status === s)?._sum.amountPaisa ?? 0;
    const owedPaisa = owed._sum.commissionPaisa ?? 0;
    const paidPaisa = sum('VERIFIED');
    return {
      owedPaisa,
      paidPaisa,
      pendingPaisa: sum('PENDING'),
      balancePaisa: owedPaisa - paidPaisa,
      deliveredShipments: owed._count._all,
    };
  }

  // ------------------------------------------------------------- carrier

  async summary(user: AuthUser) {
    const [dues, payments] = await Promise.all([
      this.duesFor(user.id),
      this.prisma.carrierPayment.findMany({
        where: { carrierId: user.id },
        select: PAYMENT_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return {
      ...dues,
      commissionBps: config().commissionBps,
      payTo: config().payTo,
      payments: payments.map(toPayment),
    };
  }

  async submit(
    user: AuthUser,
    dto: SubmitPaymentDto,
    file: UploadedPhoto | undefined,
  ) {
    if (!file)
      throw validationFailed('screenshot', 'Attach the payment screenshot.');
    if (file.size > config().maxUploadBytes)
      throw validationFailed(
        'screenshot',
        'The screenshot must be 1 MB or smaller.',
      );
    const mime = sniffImage(file.buffer);
    if (!mime)
      throw validationFailed(
        'screenshot',
        'The screenshot must be a JPEG, PNG or WebP image.',
      );
    try {
      const p = await this.prisma.carrierPayment.create({
        data: {
          carrierId: user.id,
          amountPaisa: dto.amountPaisa,
          method: dto.method,
          transactionRef: dto.transactionRef.toUpperCase(),
          screenshot: new Uint8Array(file.buffer),
          mimeType: mime,
          sizeBytes: file.size,
        },
        select: PAYMENT_SELECT,
      });
      return toPayment(p);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new AppException(
          'ALREADY_EXISTS',
          'This transaction ID has already been submitted.',
          { fields: { transactionRef: ['already submitted'] } },
        );
      }
      throw e;
    }
  }

  /** Screenshot bytes for the carrier who sent it, or any admin. */
  async screenshot(id: string, viewer: AuthUser) {
    const p = await this.prisma.carrierPayment.findUnique({
      where: { id },
      select: { carrierId: true, screenshot: true, mimeType: true },
    });
    if (!p) throw notFound('Payment');
    if (viewer.role !== 'ADMIN' && p.carrierId !== viewer.id)
      throw forbidden('This is not your payment.');
    return { bytes: Buffer.from(p.screenshot), mimeType: p.mimeType };
  }

  // --------------------------------------------------------------- admin

  async adminList(q: AdminPaymentsQuery) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const and: Prisma.CarrierPaymentWhereInput[] = [];
    if (q.status) and.push({ status: q.status });
    if (q.q) {
      const phone = phoneFragment(q.q);
      and.push({
        OR: [
          { transactionRef: contains(q.q) },
          { carrier: { fullName: contains(q.q) } },
          { carrier: { businessName: contains(q.q) } },
          ...(phone ? [{ carrier: { phone: { contains: phone } } }] : []),
        ],
      });
    }
    const where: Prisma.CarrierPaymentWhereInput = { AND: and };
    const [rows, total, pendingCount] = await Promise.all([
      this.prisma.carrierPayment.findMany({
        where,
        select: {
          ...PAYMENT_SELECT,
          carrier: {
            select: {
              id: true,
              fullName: true,
              businessName: true,
              phone: true,
              isActive: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
        // Oldest pending first, so the queue is worked in order.
        orderBy:
          q.status === 'PENDING' ? { createdAt: 'asc' } : { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.carrierPayment.count({ where }),
      this.prisma.carrierPayment.count({ where: { status: 'PENDING' } }),
    ]);
    return {
      items: rows.map((r) => ({
        ...toPayment(r),
        carrier: r.carrier,
        reviewedBy: r.reviewedBy,
      })),
      total,
      page,
      pageSize,
      pendingCount,
    };
  }

  /** Every carrier with what they owe, have paid and have waiting for review. */
  async adminDues(q: AdminDuesQuery) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const filters: Prisma.Sql[] = [Prisma.sql`u.role = 'CARRIER'`];
    if (q.q) {
      const like = `%${q.q}%`;
      const phone = phoneFragment(q.q);
      filters.push(
        phone
          ? Prisma.sql`(u.full_name ILIKE ${like} OR u.business_name ILIKE ${like} OR u.phone LIKE ${`%${phone}%`})`
          : Prisma.sql`(u.full_name ILIKE ${like} OR u.business_name ILIKE ${like})`,
      );
    }
    if (q.show !== 'all')
      filters.push(Prisma.sql`COALESCE(o.owed, 0) - COALESCE(p.paid, 0) > 0`);
    const base = Prisma.sql`
      FROM users u
      LEFT JOIN (
        SELECT t.carrier_id, SUM(s.commission_paisa)::int AS owed, COUNT(*)::int AS delivered
        FROM shipments s JOIN trips t ON t.id = s.trip_id
        WHERE s.status = 'DELIVERED'
        GROUP BY t.carrier_id
      ) o ON o.carrier_id = u.id
      LEFT JOIN (
        SELECT carrier_id,
          COALESCE(SUM(amount_paisa) FILTER (WHERE status = 'VERIFIED'), 0)::int AS paid,
          COALESCE(SUM(amount_paisa) FILTER (WHERE status = 'PENDING'), 0)::int AS pending,
          MAX(created_at) AS last_payment_at
        FROM carrier_payments
        GROUP BY carrier_id
      ) p ON p.carrier_id = u.id
      WHERE ${Prisma.join(filters, ' AND ')}`;
    const [rows, totals] = await Promise.all([
      this.prisma.$queryRaw<
        {
          id: string;
          full_name: string;
          business_name: string | null;
          phone: string;
          is_active: boolean;
          owed: number;
          delivered: number;
          paid: number;
          pending: number;
          last_payment_at: Date | null;
        }[]
      >`SELECT u.id, u.full_name, u.business_name, u.phone, u.is_active,
          COALESCE(o.owed, 0)::int AS owed, COALESCE(o.delivered, 0)::int AS delivered,
          COALESCE(p.paid, 0)::int AS paid, COALESCE(p.pending, 0)::int AS pending,
          p.last_payment_at
        ${base}
        ORDER BY COALESCE(o.owed, 0) - COALESCE(p.paid, 0) DESC, u.full_name
        LIMIT ${take} OFFSET ${skip}`,
      this.prisma.$queryRaw<
        { n: number; owed: number; paid: number; pending: number }[]
      >`SELECT COUNT(*)::int AS n,
          COALESCE(SUM(COALESCE(o.owed, 0)), 0)::bigint::float8 AS owed,
          COALESCE(SUM(COALESCE(p.paid, 0)), 0)::bigint::float8 AS paid,
          COALESCE(SUM(COALESCE(p.pending, 0)), 0)::bigint::float8 AS pending
        ${base}`,
    ]);
    const t = totals[0];
    return {
      items: rows.map((r) => ({
        id: r.id,
        carrier: {
          id: r.id,
          fullName: r.full_name,
          businessName: r.business_name,
          phone: r.phone,
          isActive: r.is_active,
        },
        owedPaisa: r.owed,
        paidPaisa: r.paid,
        pendingPaisa: r.pending,
        balancePaisa: r.owed - r.paid,
        deliveredShipments: r.delivered,
        lastPaymentAt: r.last_payment_at?.toISOString() ?? null,
      })),
      total: t.n,
      page,
      pageSize,
      totals: {
        owedPaisa: t.owed,
        paidPaisa: t.paid,
        pendingPaisa: t.pending,
        outstandingPaisa: t.owed - t.paid,
      },
    } satisfies Page<unknown> & { totals: unknown };
  }

  async verify(id: string, admin: AuthUser, note?: string) {
    return this.review(id, admin, 'VERIFIED', note?.trim() || null);
  }

  async reject(id: string, admin: AuthUser, reason: string) {
    return this.review(id, admin, 'REJECTED', reason);
  }

  private async review(
    id: string,
    admin: AuthUser,
    status: 'VERIFIED' | 'REJECTED',
    note: string | null,
  ) {
    const p = await this.prisma.carrierPayment.findUnique({
      where: { id },
      select: { carrierId: true, amountPaisa: true, method: true },
    });
    if (!p) throw notFound('Payment');
    await this.prisma.$transaction(async (tx) => {
      // Conditional on PENDING so two admins cannot both review it.
      const n = await tx.carrierPayment.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status,
          reviewNote: note,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      if (n.count === 0)
        throw invalidState('This payment has already been reviewed.');
      await recordAdminAction(
        tx,
        admin.id,
        status === 'VERIFIED' ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED',
        'PAYMENT',
        id,
        note,
      );
      const via = p.method === 'EASYPAISA' ? 'Easypaisa' : 'JazzCash';
      await this.notifications.create(
        status === 'VERIFIED'
          ? {
              userId: p.carrierId,
              kind: 'PAYMENT_VERIFIED',
              link: '/app/payments',
              title: `Payment of ${rupees(p.amountPaisa)} verified`,
              body: `Your ${via} payment has been received and taken off your dues. Thank you.`,
            }
          : {
              userId: p.carrierId,
              kind: 'PAYMENT_REJECTED',
              link: '/app/payments',
              title: `Payment of ${rupees(p.amountPaisa)} not accepted`,
              body: `We could not match your ${via} payment: ${note}. Check the amount and transaction ID and send it again.`,
            },
        tx,
      );
    });
    const row = await this.prisma.carrierPayment.findUniqueOrThrow({
      where: { id },
      select: PAYMENT_SELECT,
    });
    return toPayment(row);
  }

  /** Count for the admin overview's attention card. */
  pendingCount() {
    return this.prisma.carrierPayment.count({ where: { status: 'PENDING' } });
  }
}
