import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  SHIPMENT_INCLUDE,
  TRIP_INCLUDE,
  toShipment,
} from '../../common/mappers';
import {
  fromDateString,
  lastMonthsKarachi,
  monthKarachi,
  todayKarachi,
} from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { TripHydrator } from '../trips/trip-hydrator.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hydrator: TripHydrator,
  ) {}

  async carrier(user: AuthUser) {
    const [
      delivered,
      completedTrips,
      pendingRequests,
      activeTrips,
      upcomingRows,
    ] = await Promise.all([
      this.prisma.shipment.findMany({
        where: { trip: { carrierId: user.id }, status: 'DELIVERED' },
        select: {
          tripId: true,
          weightKg: true,
          carrierPayoutPaisa: true,
          deliveredAt: true,
        },
      }),
      this.prisma.trip.findMany({
        where: { carrierId: user.id, status: 'COMPLETED' },
        select: { id: true, capacityKg: true },
      }),
      this.prisma.shipment.count({
        where: { trip: { carrierId: user.id }, status: 'REQUESTED' },
      }),
      this.prisma.trip.count({
        where: { carrierId: user.id, status: 'IN_PROGRESS' },
      }),
      this.prisma.trip.findMany({
        where: {
          carrierId: user.id,
          status: 'OPEN',
          departureDate: { gte: fromDateString(todayKarachi()) },
        },
        include: TRIP_INCLUDE,
        orderBy: { departureDate: 'asc' },
        take: 5,
      }),
    ]);

    const thisMonth = monthKarachi(new Date());
    const months = lastMonthsKarachi(6);
    const byMonth = new Map(months.map((m) => [m, 0]));
    const kgByTrip = new Map<string, number>();
    let total = 0;
    for (const s of delivered) {
      total += s.carrierPayoutPaisa;
      kgByTrip.set(s.tripId, (kgByTrip.get(s.tripId) ?? 0) + s.weightKg);
      if (s.deliveredAt) {
        const m = monthKarachi(s.deliveredAt);
        if (byMonth.has(m))
          byMonth.set(m, byMonth.get(m)! + s.carrierPayoutPaisa);
      }
    }
    const factors = completedTrips.map((t) =>
      Math.min(1, (kgByTrip.get(t.id) ?? 0) / t.capacityKg),
    );
    const avgLoadFactor = factors.length
      ? Math.round(
          (factors.reduce((a, b) => a + b, 0) / factors.length) * 1000,
        ) / 1000
      : 0;

    return {
      totalEarningsPaisa: total,
      monthEarningsPaisa: byMonth.get(thisMonth) ?? 0,
      completedTrips: completedTrips.length,
      avgLoadFactor,
      pendingRequests,
      activeTrips,
      upcomingTrips: await this.hydrator.hydrate(upcomingRows, user),
      earningsByMonth: months.map((month) => ({
        month,
        payoutPaisa: byMonth.get(month) ?? 0,
      })),
    };
  }

  async shipper(user: AuthUser) {
    const [counts, delivered, recent] = await Promise.all([
      this.prisma.shipment.groupBy({
        by: ['status'],
        where: { shipperId: user.id },
        _count: { _all: true },
      }),
      this.prisma.shipment.findMany({
        where: { shipperId: user.id, status: 'DELIVERED' },
        select: { freightPaisa: true, fullTruckEstimatePaisa: true },
      }),
      this.prisma.shipment.findMany({
        where: { shipperId: user.id },
        include: SHIPMENT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);
    const count = (statuses: string[]) =>
      counts
        .filter((c) => statuses.includes(c.status))
        .reduce((a, c) => a + c._count._all, 0);

    return {
      totalShipments: counts.reduce((a, c) => a + c._count._all, 0),
      activeShipments: count([
        'REQUESTED',
        'ACCEPTED',
        'PICKED_UP',
        'IN_TRANSIT',
      ]),
      deliveredShipments: count(['DELIVERED']),
      totalSpentPaisa: delivered.reduce((a, s) => a + s.freightPaisa, 0),
      totalSavedPaisa: delivered.reduce(
        (a, s) => a + Math.max(0, s.fullTruckEstimatePaisa - s.freightPaisa),
        0,
      ),
      recentShipments: recent.map((s) => toShipment(s, user)),
    };
  }
}
