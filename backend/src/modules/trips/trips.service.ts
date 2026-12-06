import { Injectable } from '@nestjs/common';
import { ShipmentStatus, TripStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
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
import { bulkTransition } from '../shipments/shipment-events';
import { CreateTripDto } from './dto/trip.dto';
import { TripHydrator } from './trip-hydrator.service';

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hydrator: TripHydrator,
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
      await bulkTransition(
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
      await bulkTransition(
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
    });
    return this.get(id, carrier);
  }

  /** Cancel before any pickup: REQUESTED → EXPIRED, ACCEPTED → CANCELLED (kg released). */
  async cancel(id: string, carrier: AuthUser, reason: string) {
    await this.assertOwner(id, carrier);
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
        statusReason: `Trip cancelled by carrier: ${reason}`.slice(0, 300),
      };
      await bulkTransition(
        tx,
        id,
        'REQUESTED',
        'EXPIRED',
        carrier.id,
        'Trip cancelled',
        closed,
      );
      await bulkTransition(
        tx,
        id,
        'ACCEPTED',
        'CANCELLED',
        carrier.id,
        'Trip cancelled',
        { ...closed, otpCode: null },
      );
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
