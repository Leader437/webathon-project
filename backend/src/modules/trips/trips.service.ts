import { Injectable } from '@nestjs/common';
import { Prisma, ShipmentStatus, TripStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  forbidden,
  invalidState,
  notFound,
  validationFailed,
} from '../../common/errors';
import {
  SHIPMENT_INCLUDE,
  TRIP_INCLUDE,
  toShipment,
} from '../../common/mappers';
import { fromDateString, todayKarachi } from '../../common/utils/dates';
import { normalizePhone } from '../../common/utils/phone';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RouteAlertsService } from '../route-alerts/route-alerts.service';
import {
  bulkTransition,
  laneOf,
  shipperAlerts,
} from '../shipments/shipment-events';
import { CreateTripDto, UpdateTripDto } from './dto/trip.dto';
import { TripHydrator } from './trip-hydrator.service';

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hydrator: TripHydrator,
    private readonly notifications: NotificationsService,
    private readonly routeAlerts: RouteAlertsService,
  ) {}

  async create(carrier: AuthUser, dto: CreateTripDto) {
    if (dto.departureDate < todayKarachi()) {
      throw validationFailed(
        'departureDate',
        'Departure date cannot be in the past.',
      );
    }
    const found = await this.prisma.city.count({
      where: { id: { in: dto.stopCityIds } },
    });
    if (found !== dto.stopCityIds.length)
      throw validationFailed('stopCityIds', 'One or more cities do not exist.');

    const trip = await this.prisma.trip.create({
      data: {
        carrierId: carrier.id,
        truckType: dto.truckType,
        truckRegNo: dto.truckRegNo.toUpperCase().replace(/\s+/g, ' '),
        capacityKg: dto.capacityKg,
        ratePerKgPaisa: dto.ratePerKgPaisa,
        departureDate: fromDateString(dto.departureDate),
        driverName: dto.driverName ?? null,
        driverPhone: dto.driverPhone ? normalizePhone(dto.driverPhone) : null,
        notes: dto.notes ?? null,
        stops: {
          create: dto.stopCityIds.map((cityId, seq) => ({ cityId, seq })),
        },
      },
      include: TRIP_INCLUDE,
    });
    await this.routeAlerts.tripPosted(trip);
    return (await this.hydrator.hydrate([trip], carrier))[0];
  }

  async mine(carrier: AuthUser, statuses?: TripStatus[]) {
    const rows = await this.prisma.trip.findMany({
      where: {
        carrierId: carrier.id,
        ...(statuses ? { status: { in: statuses } } : {}),
      },
      include: TRIP_INCLUDE,
      orderBy: [{ departureDate: 'desc' }, { createdAt: 'desc' }],
    });
    return this.hydrator.hydrate(rows, carrier);
  }

  async get(id: string, viewer: AuthUser) {
    const trip = await this.hydrator.one(id, viewer);
    if (!trip) throw notFound('Trip');
    return trip;
  }

  /** OPEN → IN_PROGRESS; pending requests expire. */
  async start(id: string, carrier: AuthUser) {
    await this.assertOwner(id, carrier);
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.trip.updateMany({
        where: { id, status: 'OPEN' },
        data: { status: 'IN_PROGRESS', startedAt: new Date() },
      });
      if (n.count === 0)
        throw invalidState('Only an open trip can be started.');
      const expired = await bulkTransition(
        tx,
        id,
        'REQUESTED',
        'EXPIRED',
        carrier.id,
        'Trip started',
        {
          closedAt: new Date(),
          statusReason: 'Trip started before this request was accepted',
        },
      );
      await this.tellExpired(tx, expired);
    });
    return this.get(id, carrier);
  }

  /** OPEN/IN_PROGRESS → COMPLETED when no accepted or moving shipments remain. */
  async complete(id: string, carrier: AuthUser) {
    await this.assertOwner(id, carrier);
    await this.prisma.$transaction(async (tx) => {
      const active = await tx.shipment.count({
        where: {
          tripId: id,
          status: { in: ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'] },
        },
      });
      if (active > 0)
        throw invalidState(
          `${active} shipment(s) on this trip are not delivered yet.`,
        );
      const n = await tx.trip.updateMany({
        where: { id, status: { in: ['OPEN', 'IN_PROGRESS'] } },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      if (n.count === 0)
        throw invalidState('This trip is already completed or cancelled.');
      const expired = await bulkTransition(
        tx,
        id,
        'REQUESTED',
        'EXPIRED',
        carrier.id,
        'Trip completed',
        {
          closedAt: new Date(),
          statusReason: 'Trip completed',
        },
      );
      await this.tellExpired(tx, expired);
    });
    return this.get(id, carrier);
  }

  private tellExpired(
    tx: Prisma.TransactionClient,
    expired: Awaited<ReturnType<typeof bulkTransition>>,
  ) {
    return this.notifications.createMany(
      shipperAlerts(expired, 'BOOKING_EXPIRED', (s) => ({
        title: `${s.referenceCode} was not answered in time`,
        body: `The truck left before the carrier accepted your ${laneOf(s)} request. Look for another truck on this route.`,
      })),
      tx,
    );
  }

  /** Cancel before any pickup: REQUESTED → EXPIRED, ACCEPTED → CANCELLED (kg released). */
  async cancel(id: string, carrier: AuthUser, reason: string) {
    await this.assertOwner(id, carrier);
    await this.cancelAs(id, carrier.id, reason, 'carrier');
    return this.get(id, carrier);
  }

  /**
   * Shared by the carrier and the admin panel: cancels an OPEN/IN_PROGRESS trip
   * unless goods were already picked up, expiring pending requests and cancelling
   * accepted ones. All in one transaction.
   */
  async cancelAs(
    id: string,
    actorId: string,
    reason: string,
    by: 'carrier' | 'admin',
    after?: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const moved = await tx.shipment.count({
        where: {
          tripId: id,
          status: { in: ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'] },
        },
      });
      if (moved > 0)
        throw invalidState(
          'Goods have already been picked up on this trip; it cannot be cancelled.',
        );
      const n = await tx.trip.updateMany({
        where: { id, status: { in: ['OPEN', 'IN_PROGRESS'] } },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: reason,
          bookedKg: 0,
        },
      });
      if (n.count === 0)
        throw invalidState('This trip is already completed or cancelled.');
      const closed = {
        closedAt: new Date(),
        statusReason: `Trip cancelled by ${by}: ${reason}`.slice(0, 300),
      };
      const expired = await bulkTransition(
        tx,
        id,
        'REQUESTED',
        'EXPIRED',
        actorId,
        'Trip cancelled',
        closed,
      );
      const dropped = await bulkTransition(
        tx,
        id,
        'ACCEPTED',
        'CANCELLED',
        actorId,
        'Trip cancelled',
        { ...closed, otpCode: null },
      );
      await this.notifications.createMany(
        shipperAlerts([...expired, ...dropped], 'BOOKING_CANCELLED', (s) => ({
          title: `Truck cancelled: ${s.referenceCode}`,
          body: `The ${laneOf(s)} truck is not going. Book another one on the same route. Reason: ${reason}`,
        })),
        tx,
      );
      if (by === 'admin') {
        const { carrierId } = await tx.trip.findUniqueOrThrow({
          where: { id },
          select: { carrierId: true },
        });
        await this.notifications.create(
          {
            userId: carrierId,
            kind: 'TRIP_CLOSED',
            title: 'WapsiLoad support cancelled your trip',
            body: `Reason: ${reason}`,
            link: `/app/my-trips/${id}`,
          },
          tx,
        );
      }
      if (after) await after(tx);
    });
  }

  /**
   * Edit an OPEN trip. Rate changes apply to new requests only (existing ones keep
   * their price snapshot). Date may change only before any request is accepted;
   * the route only before any request exists. Capacity can never drop below booked kg.
   */
  async update(id: string, carrier: AuthUser, dto: UpdateTripDto) {
    const trip = await this.assertOwner(id, carrier);
    if (trip.status !== 'OPEN')
      throw invalidState('Only an open trip can be edited.');
    if (dto.departureDate !== undefined && dto.departureDate < todayKarachi()) {
      throw validationFailed(
        'departureDate',
        'Departure date cannot be in the past.',
      );
    }
    if (dto.stopCityIds) {
      const found = await this.prisma.city.count({
        where: { id: { in: dto.stopCityIds } },
      });
      if (found !== dto.stopCityIds.length) {
        throw validationFailed(
          'stopCityIds',
          'One or more cities do not exist.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.departureDate !== undefined || dto.stopCityIds) {
        const committed = await tx.shipment.count({
          where: {
            tripId: id,
            status: {
              in: ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'],
            },
          },
        });
        if (committed > 0) {
          throw invalidState(
            'Date and route cannot change after a request has been accepted.',
          );
        }
      }
      if (dto.stopCityIds) {
        // Shipments reference stops, so the route is only editable before any request.
        const any = await tx.shipment.count({ where: { tripId: id } });
        if (any > 0)
          throw invalidState(
            'The route cannot change once shippers have sent requests.',
          );
        await tx.tripStop.deleteMany({ where: { tripId: id } });
        await tx.tripStop.createMany({
          data: dto.stopCityIds.map((cityId, seq) => ({
            tripId: id,
            cityId,
            seq,
          })),
        });
      }
      if (dto.capacityKg !== undefined) {
        // Conditional update: never below what is already booked (race-safe).
        const n = await tx.trip.updateMany({
          where: { id, status: 'OPEN', bookedKg: { lte: dto.capacityKg } },
          data: { capacityKg: dto.capacityKg },
        });
        if (n.count === 0) {
          const t = await tx.trip.findUniqueOrThrow({
            where: { id },
            select: { bookedKg: true, status: true },
          });
          if (t.status !== 'OPEN')
            throw invalidState('Only an open trip can be edited.');
          throw new AppException(
            'CAPACITY_BELOW_BOOKED',
            `Capacity cannot be below the ${t.bookedKg} kg already booked.`,
            { bookedKg: t.bookedKg },
          );
        }
      }
      const data: Prisma.TripUpdateManyMutationInput = {
        ...(dto.ratePerKgPaisa !== undefined
          ? { ratePerKgPaisa: dto.ratePerKgPaisa }
          : {}),
        ...(dto.departureDate !== undefined
          ? { departureDate: fromDateString(dto.departureDate) }
          : {}),
        ...(dto.driverName !== undefined ? { driverName: dto.driverName } : {}),
        ...(dto.driverPhone !== undefined
          ? {
              driverPhone:
                dto.driverPhone === null
                  ? null
                  : normalizePhone(dto.driverPhone),
            }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      };
      // Prisma reports 0 rows for an empty update, so only run it when there is data.
      if (Object.keys(data).length > 0) {
        const n = await tx.trip.updateMany({
          where: { id, status: 'OPEN' },
          data,
        });
        if (n.count === 0)
          throw invalidState('Only an open trip can be edited.');
      }
    });
    return this.get(id, carrier);
  }

  async shipments(id: string, carrier: AuthUser, statuses?: ShipmentStatus[]) {
    await this.assertOwner(id, carrier);
    const rows = await this.prisma.shipment.findMany({
      where: { tripId: id, ...(statuses ? { status: { in: statuses } } : {}) },
      include: SHIPMENT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((s) => toShipment(s, carrier));
  }

  async assertOwner(id: string, carrier: AuthUser) {
    const trip = await this.prisma.trip.findUnique({
      where: { id },
      select: { carrierId: true, status: true },
    });
    if (!trip) throw notFound('Trip');
    if (trip.carrierId !== carrier.id)
      throw forbidden('This is not your trip.');
    return trip;
  }
}
