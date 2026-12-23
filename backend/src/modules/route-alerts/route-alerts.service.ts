import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { invalidState, notFound, validationFailed } from '../../common/errors';
import type { TripRow } from '../../common/mappers';
import {
  addDays,
  fromDateString,
  toDateString,
  todayKarachi,
} from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { CreateRouteAlertDto } from './route-alerts.dto';

export const MAX_ACTIVE_ALERTS = 10;
const MAX_DAYS_AHEAD = 90;

const CITY = { select: { id: true, name: true } } as const;
const ALERT_INCLUDE = { origin: CITY, destination: CITY } as const;
type AlertRow = Prisma.RouteAlertGetPayload<{ include: typeof ALERT_INCLUDE }>;

const toAlert = (a: AlertRow) => ({
  id: a.id,
  origin: a.origin,
  destination: a.destination,
  weightKg: a.weightKg,
  dateFrom: toDateString(a.dateFrom),
  dateTo: toDateString(a.dateTo),
  matchCount: a.matchCount,
  lastMatchedAt: a.lastMatchedAt?.toISOString() ?? null,
  createdAt: a.createdAt.toISOString(),
});

/** Shippers waiting for a truck: told when one is posted, and shown to carriers as demand. */
@Injectable()
export class RouteAlertsService {
  private readonly log = new Logger(RouteAlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async mine(shipper: AuthUser) {
    const rows = await this.prisma.routeAlert.findMany({
      where: {
        shipperId: shipper.id,
        dateTo: { gte: fromDateString(todayKarachi()) },
      },
      include: ALERT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toAlert);
  }

  /** Saving the same route again replaces the earlier alert instead of adding a second. */
  async create(shipper: AuthUser, dto: CreateRouteAlertDto) {
    const today = todayKarachi();
    if (dto.originCityId === dto.destinationCityId)
      throw validationFailed(
        'destinationCityId',
        'Origin and destination must be different cities.',
      );
    if (dto.dateTo < today)
      throw validationFailed('dateTo', 'This date has passed.');
    if (dto.dateTo < dto.dateFrom)
      throw validationFailed('dateTo', 'Must be on or after the first date.');
    if (dto.dateTo > addDays(today, MAX_DAYS_AHEAD))
      throw validationFailed(
        'dateTo',
        `Choose a date within the next ${MAX_DAYS_AHEAD} days.`,
      );
    const cities = await this.prisma.city.count({
      where: { id: { in: [dto.originCityId, dto.destinationCityId] } },
    });
    if (cities !== 2)
      throw validationFailed('originCityId', 'Choose cities from the list.');

    const route = {
      shipperId: shipper.id,
      originCityId: dto.originCityId,
      destinationCityId: dto.destinationCityId,
    };
    const row = await this.prisma.$transaction(async (tx) => {
      // Serialises one shipper's saves, so the limit cannot be raced past.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${shipper.id}::uuid FOR UPDATE`;
      await tx.routeAlert.deleteMany({ where: route });
      const active = await tx.routeAlert.count({
        where: {
          shipperId: shipper.id,
          dateTo: { gte: fromDateString(today) },
        },
      });
      if (active >= MAX_ACTIVE_ALERTS)
        throw invalidState(
          `You can have ${MAX_ACTIVE_ALERTS} route alerts at a time. Remove one first.`,
        );
      return tx.routeAlert.create({
        data: {
          ...route,
          weightKg: dto.weightKg,
          dateFrom: fromDateString(dto.dateFrom),
          dateTo: fromDateString(dto.dateTo),
        },
        include: ALERT_INCLUDE,
      });
    });
    return toAlert(row);
  }

  async remove(id: string, shipper: AuthUser): Promise<void> {
    const n = await this.prisma.routeAlert.deleteMany({
      where: { id, shipperId: shipper.id },
    });
    if (n.count === 0) throw notFound('Route alert');
  }

  /** Waiting loads per route for carriers. Totals only: no names, no numbers. */
  async demand() {
    const today = fromDateString(todayKarachi());
    const groups = await this.prisma.routeAlert.groupBy({
      by: ['originCityId', 'destinationCityId'],
      where: { dateTo: { gte: today }, shipper: { isActive: true } },
      _sum: { weightKg: true },
      _count: { _all: true },
      _min: { dateFrom: true },
      _max: { dateTo: true },
      orderBy: { _sum: { weightKg: 'desc' } },
      take: 20,
    });
    if (groups.length === 0) return [];
    const cities = await this.prisma.city.findMany({
      where: {
        id: {
          in: groups.flatMap((g) => [g.originCityId, g.destinationCityId]),
        },
      },
      select: { id: true, name: true },
    });
    const byId = new Map(cities.map((c) => [c.id, c]));
    return groups.map((g) => {
      const from = g._min.dateFrom!;
      return {
        origin: byId.get(g.originCityId)!,
        destination: byId.get(g.destinationCityId)!,
        shippers: g._count._all,
        weightKg: g._sum.weightKg ?? 0,
        dateFrom: toDateString(from < today ? today : from),
        dateTo: toDateString(g._max.dateTo!),
      };
    });
  }

  /**
   * Tells every shipper whose saved route this new trip covers. Never throws:
   * the trip is already posted, and an alert problem must not look like a failure.
   */
  async tripPosted(trip: TripRow): Promise<void> {
    try {
      const seqOf = new Map(trip.stops.map((s) => [s.cityId, s.seq]));
      const cityIds = [...seqOf.keys()];
      const alerts = (
        await this.prisma.routeAlert.findMany({
          where: {
            originCityId: { in: cityIds },
            destinationCityId: { in: cityIds },
            weightKg: { lte: trip.capacityKg - trip.bookedKg },
            dateFrom: { lte: trip.departureDate },
            dateTo: { gte: trip.departureDate },
            shipper: { isActive: true },
          },
          include: ALERT_INCLUDE,
          take: 500,
        })
      ).filter(
        (a) => seqOf.get(a.originCityId)! < seqOf.get(a.destinationCityId)!,
      );
      if (alerts.length === 0) return;
      const date = toDateString(trip.departureDate);
      await this.prisma.$transaction(async (tx) => {
        await tx.routeAlert.updateMany({
          where: { id: { in: alerts.map((a) => a.id) } },
          data: { matchCount: { increment: 1 }, lastMatchedAt: new Date() },
        });
        await this.notifications.createMany(
          alerts.map((a) => ({
            userId: a.shipperId,
            kind: 'ROUTE_MATCH' as const,
            title: `Truck found: ${a.origin.name} to ${a.destination.name}`,
            body: `A truck with room for your ${new Intl.NumberFormat('en-PK').format(a.weightKg)} kg leaves on ${date}. Request space before it fills up.`,
            link: `/app/search?originCityId=${a.originCityId}&destinationCityId=${a.destinationCityId}&date=${date}&weightKg=${a.weightKg}`,
          })),
          tx,
        );
      });
    } catch (e) {
      this.log.error(
        `Route alerts for trip ${trip.id} failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }
}
