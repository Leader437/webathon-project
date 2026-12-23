import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  addDays,
  fromDateString,
  todayKarachi,
} from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { PasswordResetService } from '../auth/password-reset.service';
import { AdminService } from './admin.service';
import type { OverviewRange } from './admin.dto';

const SHIPMENT_STATUSES = [
  'REQUESTED',
  'ACCEPTED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
] as const;
const TRIP_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;
const LIVE_SHIPMENT = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'] as const;
const CLOSED_SHIPMENT = ['REJECTED', 'CANCELLED', 'EXPIRED'] as const;

/** Karachi midnight (UTC+5, no DST) of a YYYY-MM-DD date. */
const karachiMidnight = (date: string) => new Date(`${date}T00:00:00+05:00`);

interface DayCount {
  d: string;
  n: number;
}
interface DayMoney extends DayCount {
  gmv: number;
  commission: number;
}

@Injectable()
export class AdminAnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminService,
    private readonly resets: PasswordResetService,
  ) {}

  /** Business overview for the admin dashboard: KPIs for the window, all-time totals, daily series, mixes and alerts. */
  async overview(days: OverviewRange = 30) {
    const to = todayKarachi();
    const from = addDays(to, -(days - 1));
    const since = karachiMidnight(from);
    const prevSince = karachiMidnight(addDays(from, -days));
    const staleBefore = new Date(Date.now() - 48 * 3600_000);

    const [
      usersByRole,
      shipmentsByStatus,
      tripsByStatus,
      window,
      previous,
      liveCapacity,
      newUsers,
      prevNewUsers,
      newShipments,
      prevNewShipments,
      seriesCreated,
      seriesDelivered,
      seriesSignups,
      goodsMix,
      truckMix,
      topRoutes,
      topCarriers,
      otpLocked,
      staleRequests,
      overdueTrips,
      recentActions,
    ] = await Promise.all([
      this.prisma.user.groupBy({
        by: ['role', 'isActive'],
        _count: { _all: true },
      }),
      this.prisma.shipment.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { freightPaisa: true, commissionPaisa: true },
      }),
      this.prisma.trip.groupBy({ by: ['status'], _count: { _all: true } }),
      this.deliveredBetween(since, null),
      this.deliveredBetween(prevSince, since),
      this.prisma.trip.aggregate({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
        _sum: { capacityKg: true, bookedKg: true },
      }),
      this.prisma.user.count({ where: { createdAt: { gte: since } } }),
      this.prisma.user.count({
        where: { createdAt: { gte: prevSince, lt: since } },
      }),
      this.prisma.shipment.count({ where: { createdAt: { gte: since } } }),
      this.prisma.shipment.count({
        where: { createdAt: { gte: prevSince, lt: since } },
      }),
      this.prisma.$queryRaw<DayCount[]>`
        SELECT to_char((created_at AT TIME ZONE 'Asia/Karachi')::date, 'YYYY-MM-DD') AS d,
               count(*)::int AS n
          FROM shipments WHERE created_at >= ${since}
         GROUP BY 1`,
      this.prisma.$queryRaw<DayMoney[]>`
        SELECT to_char((delivered_at AT TIME ZONE 'Asia/Karachi')::date, 'YYYY-MM-DD') AS d,
               count(*)::int AS n,
               coalesce(sum(freight_paisa), 0)::float8 AS gmv,
               coalesce(sum(commission_paisa), 0)::float8 AS commission
          FROM shipments
         WHERE status = 'DELIVERED' AND delivered_at >= ${since}
         GROUP BY 1`,
      this.prisma.$queryRaw<DayCount[]>`
        SELECT to_char((created_at AT TIME ZONE 'Asia/Karachi')::date, 'YYYY-MM-DD') AS d,
               count(*)::int AS n
          FROM users WHERE created_at >= ${since}
         GROUP BY 1`,
      this.prisma.shipment.groupBy({
        by: ['goodsCategory'],
        where: { status: { notIn: [...CLOSED_SHIPMENT] } },
        _count: { _all: true },
        _sum: { weightKg: true },
      }),
      this.prisma.trip.groupBy({
        by: ['truckType'],
        where: { status: { not: 'CANCELLED' } },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<
        {
          from: string;
          to: string;
          shipments: number;
          weightKg: number;
          gmv: number;
        }[]
      >`
        SELECT pc.name AS "from", dc.name AS "to",
               count(*)::int AS shipments,
               coalesce(sum(s.weight_kg), 0)::float8 AS "weightKg",
               coalesce(sum(s.freight_paisa) FILTER (WHERE s.status = 'DELIVERED'), 0)::float8 AS gmv
          FROM shipments s
          JOIN trip_stops ps ON ps.id = s.pickup_stop_id
          JOIN cities pc ON pc.id = ps.city_id
          JOIN trip_stops ds ON ds.id = s.drop_stop_id
          JOIN cities dc ON dc.id = ds.city_id
         WHERE s.status NOT IN ('REJECTED', 'CANCELLED', 'EXPIRED')
         GROUP BY pc.name, dc.name
         ORDER BY shipments DESC, gmv DESC
         LIMIT 5`,
      this.prisma.$queryRaw<
        {
          id: string;
          fullName: string;
          businessName: string | null;
          delivered: number;
          payout: number;
        }[]
      >`
        SELECT u.id, u.full_name AS "fullName", u.business_name AS "businessName",
               count(s.id)::int AS delivered,
               coalesce(sum(s.carrier_payout_paisa), 0)::float8 AS payout
          FROM shipments s
          JOIN trips t ON t.id = s.trip_id
          JOIN users u ON u.id = t.carrier_id
         WHERE s.status = 'DELIVERED'
         GROUP BY u.id
         ORDER BY payout DESC, delivered DESC
         LIMIT 5`,
      this.prisma.shipment.count({
        where: {
          status: { in: ['PICKED_UP', 'IN_TRANSIT'] },
          otpLockedUntil: { gt: new Date() },
        },
      }),
      this.prisma.shipment.count({
        where: { status: 'REQUESTED', createdAt: { lt: staleBefore } },
      }),
      this.prisma.trip.count({
        where: { status: 'OPEN', departureDate: { lt: fromDateString(to) } },
      }),
      this.admin.audit({ page: 1, pageSize: 6 }),
    ]);

    // --- totals ---------------------------------------------------------
    const users = {
      total: 0,
      shippers: 0,
      carriers: 0,
      admins: 0,
      suspended: 0,
    };
    for (const r of usersByRole) {
      const n = r._count._all;
      users.total += n;
      if (r.role === 'SHIPPER') users.shippers += n;
      if (r.role === 'CARRIER') users.carriers += n;
      if (r.role === 'ADMIN') users.admins += n;
      if (!r.isActive) users.suspended += n;
    }
    const shipments = Object.fromEntries(
      SHIPMENT_STATUSES.map((s) => [s, 0]),
    ) as Record<(typeof SHIPMENT_STATUSES)[number], number>;
    let allTimeGmvPaisa = 0;
    let allTimeCommissionPaisa = 0;
    let pipelinePaisa = 0;
    for (const r of shipmentsByStatus) {
      shipments[r.status] = r._count._all;
      if (r.status === 'DELIVERED') {
        allTimeGmvPaisa = r._sum.freightPaisa ?? 0;
        allTimeCommissionPaisa = r._sum.commissionPaisa ?? 0;
      }
      if ((LIVE_SHIPMENT as readonly string[]).includes(r.status))
        pipelinePaisa += r._sum.freightPaisa ?? 0;
    }
    const trips = Object.fromEntries(
      TRIP_STATUSES.map((s) => [s, 0]),
    ) as Record<(typeof TRIP_STATUSES)[number], number>;
    for (const r of tripsByStatus) trips[r.status] = r._count._all;
    const sum = (o: Record<string, number>) =>
      Object.values(o).reduce((a, b) => a + b, 0);

    // --- daily series (every day in the window, zero-filled) -------------
    const created = new Map(seriesCreated.map((r) => [r.d, r.n]));
    const delivered = new Map(seriesDelivered.map((r) => [r.d, r]));
    const signups = new Map(seriesSignups.map((r) => [r.d, r.n]));
    const series = Array.from({ length: days }, (_, i) => {
      const date = addDays(from, i);
      const dv = delivered.get(date);
      return {
        date,
        newShipments: created.get(date) ?? 0,
        delivered: dv?.n ?? 0,
        gmvPaisa: dv?.gmv ?? 0,
        commissionPaisa: dv?.commission ?? 0,
        newUsers: signups.get(date) ?? 0,
      };
    });

    // Platform dues from carriers (see PaymentsService).
    const [
      pendingPayments,
      pendingVerifications,
      openTickets,
      passwordResets,
      collected,
    ] = await Promise.all([
      this.prisma.carrierPayment.count({ where: { status: 'PENDING' } }),
      this.prisma.carrierVerification.count({ where: { status: 'PENDING' } }),
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      this.resets.countWaiting(),
      this.prisma.carrierPayment.aggregate({
        where: { status: 'VERIFIED' },
        _sum: { amountPaisa: true },
      }),
    ]);
    const collectedPaisa = collected._sum.amountPaisa ?? 0;

    return {
      range: { days, from, to },
      kpis: {
        gmvPaisa: window.gmvPaisa,
        commissionPaisa: window.commissionPaisa,
        carrierPayoutPaisa: window.carrierPayoutPaisa,
        deliveredShipments: window.count,
        deliveredKg: window.weightKg,
        newShipments,
        newUsers,
        previous: {
          gmvPaisa: previous.gmvPaisa,
          commissionPaisa: previous.commissionPaisa,
          deliveredShipments: previous.count,
          newShipments: prevNewShipments,
          newUsers: prevNewUsers,
        },
      },
      totals: {
        users,
        trips: { ...trips, total: sum(trips) },
        shipments: { ...shipments, total: sum(shipments) },
        allTimeGmvPaisa,
        allTimeCommissionPaisa,
        pipelinePaisa,
        collectedPaisa,
        outstandingPaisa: allTimeCommissionPaisa - collectedPaisa,
      },
      capacity: {
        liveCapacityKg: liveCapacity._sum.capacityKg ?? 0,
        liveBookedKg: liveCapacity._sum.bookedKg ?? 0,
      },
      series,
      goodsMix: goodsMix
        .map((g) => ({
          category: g.goodsCategory,
          shipments: g._count._all,
          weightKg: g._sum.weightKg ?? 0,
        }))
        .sort((a, b) => b.shipments - a.shipments),
      truckMix: truckMix
        .map((t) => ({ truckType: t.truckType, trips: t._count._all }))
        .sort((a, b) => b.trips - a.trips),
      topRoutes: topRoutes.map((r) => ({
        from: r.from,
        to: r.to,
        shipments: r.shipments,
        weightKg: r.weightKg,
        gmvPaisa: r.gmv,
      })),
      topCarriers: topCarriers.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        businessName: c.businessName,
        delivered: c.delivered,
        payoutPaisa: c.payout,
      })),
      attention: {
        otpLocked,
        staleRequests,
        overdueTrips,
        pendingPayments,
        pendingVerifications,
        openTickets,
        passwordResets,
      },
      recentActions: recentActions.items,
    };
  }

  private async deliveredBetween(gte: Date, lt: Date | null) {
    const where: Prisma.ShipmentWhereInput = {
      status: 'DELIVERED',
      deliveredAt: lt ? { gte, lt } : { gte },
    };
    const a = await this.prisma.shipment.aggregate({
      where,
      _count: { _all: true },
      _sum: {
        freightPaisa: true,
        commissionPaisa: true,
        carrierPayoutPaisa: true,
        weightKg: true,
      },
    });
    return {
      count: a._count._all,
      gmvPaisa: a._sum.freightPaisa ?? 0,
      commissionPaisa: a._sum.commissionPaisa ?? 0,
      carrierPayoutPaisa: a._sum.carrierPayoutPaisa ?? 0,
      weightKg: a._sum.weightKg ?? 0,
    };
  }
}
