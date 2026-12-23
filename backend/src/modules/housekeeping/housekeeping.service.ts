import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import {
  addDays,
  fromDateString,
  todayKarachi,
} from '../../common/utils/dates';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  bulkTransition,
  laneOf,
  shipperAlerts,
} from '../shipments/shipment-events';

const HOUR_MS = 60 * 60 * 1000;
/** An untouched, empty trip is closed this many days after its departure date. */
export const CLOSE_AFTER_DAYS = 2;
const KEEP_READ_ALERTS_DAYS = 90;
const KEEP_OLD_REQUESTS_DAYS = 30;
const BATCH = 200;

/**
 * Closes what time has passed by. Runs at start-up and every hour. Every step is
 * conditional on the current state, so running it twice, or on two instances at
 * once, does no harm.
 */
@Injectable()
export class HousekeepingService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly log = new Logger(HousekeepingService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onApplicationBootstrap() {
    if (config().nodeEnv === 'test') return;
    const tick = () =>
      void this.run().catch((e: unknown) =>
        this.log.error(
          `Housekeeping failed: ${e instanceof Error ? e.message : String(e)}`,
        ),
      );
    // A short delay keeps start-up (and the health check) fast.
    setTimeout(tick, 10_000).unref();
    this.timer = setInterval(tick, HOUR_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async run() {
    const result = {
      expiredRequests: await this.expireRequests(),
      closedTrips: await this.closeEmptyTrips(),
      remindedTrips: await this.remindUnstartedTrips(),
    };
    await this.prune();
    if (Object.values(result).some((n) => n > 0))
      this.log.log(
        `Expired ${result.expiredRequests} requests, closed ${result.closedTrips} trips, reminded ${result.remindedTrips} carriers`,
      );
    return result;
  }

  /** Requests still unanswered after the departure date will never travel. */
  private async expireRequests(): Promise<number> {
    const today = fromDateString(todayKarachi());
    const trips = await this.prisma.trip.findMany({
      where: {
        status: 'OPEN',
        departureDate: { lt: today },
        shipments: { some: { status: 'REQUESTED' } },
      },
      select: { id: true },
      take: BATCH,
    });
    let count = 0;
    for (const { id } of trips) {
      count += await this.prisma.$transaction(async (tx) => {
        // Same lock order as accepting a request: trip first.
        await tx.$queryRaw`SELECT id FROM trips WHERE id = ${id}::uuid FOR UPDATE`;
        const expired = await bulkTransition(
          tx,
          id,
          'REQUESTED',
          'EXPIRED',
          null,
          'Departure date passed',
          {
            closedAt: new Date(),
            statusReason: 'The departure date passed without an answer',
          },
        );
        await this.notifications.createMany(
          shipperAlerts(expired, 'BOOKING_EXPIRED', (s) => ({
            title: `${s.referenceCode} was not answered in time`,
            body: `The departure date for your ${laneOf(s)} request has passed. Look for another truck on this route.`,
          })),
          tx,
        );
        return expired.length;
      });
    }
    return count;
  }

  private async closeEmptyTrips(): Promise<number> {
    const cutoff = fromDateString(addDays(todayKarachi(), -CLOSE_AFTER_DAYS));
    const trips = await this.prisma.trip.findMany({
      where: { status: 'OPEN', departureDate: { lt: cutoff }, bookedKg: 0 },
      select: { id: true, carrierId: true, truckRegNo: true },
      take: BATCH,
    });
    let count = 0;
    for (const t of trips) {
      count += await this.prisma.$transaction(async (tx) => {
        const n = await tx.trip.updateMany({
          where: {
            id: t.id,
            status: 'OPEN',
            bookedKg: 0,
            departureDate: { lt: cutoff },
            shipments: { none: { status: 'REQUESTED' } },
          },
          data: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            cancelReason: 'Closed automatically: the departure date passed',
          },
        });
        if (n.count === 0) return 0;
        await this.notifications.create(
          {
            userId: t.carrierId,
            kind: 'TRIP_CLOSED',
            title: `Old trip closed: ${t.truckRegNo}`,
            body: 'Its departure date passed with no bookings. You can post it again with a new date.',
            link: `/app/my-trips/${t.id}`,
          },
          tx,
        );
        return 1;
      });
    }
    return count;
  }

  /** One reminder per trip that has bookings but was never started. */
  private async remindUnstartedTrips(): Promise<number> {
    const trips = await this.prisma.trip.findMany({
      where: {
        status: 'OPEN',
        departureDate: { lt: fromDateString(todayKarachi()) },
        bookedKg: { gt: 0 },
      },
      select: { id: true, carrierId: true, truckRegNo: true },
      take: BATCH,
    });
    if (trips.length === 0) return 0;
    const linkOf = (id: string) => `/app/my-trips/${id}`;
    const sent = await this.prisma.notification.findMany({
      where: {
        kind: 'TRIP_OVERDUE',
        userId: { in: trips.map((t) => t.carrierId) },
        link: { in: trips.map((t) => linkOf(t.id)) },
      },
      select: { link: true },
    });
    const done = new Set(sent.map((n) => n.link));
    const due = trips.filter((t) => !done.has(linkOf(t.id)));
    await this.notifications.createMany(
      due.map((t) => ({
        userId: t.carrierId,
        kind: 'TRIP_OVERDUE' as const,
        title: `Has ${t.truckRegNo} left?`,
        body: 'The departure date has passed and shippers are waiting. Start the trip, or cancel it so they can book another truck.',
        link: linkOf(t.id),
      })),
    );
    return due.length;
  }

  /** Keeps small tables small: the database plan is limited. */
  private async prune(): Promise<void> {
    const ago = (days: number) => new Date(Date.now() - days * 24 * HOUR_MS);
    await this.prisma.$transaction([
      this.prisma.routeAlert.deleteMany({
        where: { dateTo: { lt: ago(KEEP_OLD_REQUESTS_DAYS) } },
      }),
      this.prisma.passwordReset.deleteMany({
        where: { createdAt: { lt: ago(KEEP_OLD_REQUESTS_DAYS) } },
      }),
      this.prisma.notification.deleteMany({
        where: {
          readAt: { not: null },
          createdAt: { lt: ago(KEEP_READ_ALERTS_DAYS) },
        },
      }),
    ]);
  }
}
