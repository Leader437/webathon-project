import { Injectable } from '@nestjs/common';
import { Prisma, ShipmentStatus } from '@prisma/client';
import { config } from '../../config/env';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  forbidden,
  invalidState,
  notFound,
} from '../../common/errors';
import {
  SHIPMENT_INCLUDE,
  ShipmentDto,
  toShipment,
} from '../../common/mappers';
import {
  otpCode,
  referenceCode,
  trackingToken,
} from '../../common/utils/codes';
import { normalizePhone } from '../../common/utils/phone';
import { PrismaService } from '../../prisma/prisma.service';
import { commission, quote } from '../pricing/pricing.calc';
import { PricingService } from '../pricing/pricing.service';
import {
  CreateShipmentDto,
  DirectBookingDto,
  ShipmentDetailsDto,
} from './dto/shipment.dto';

type Tx = Prisma.TransactionClient;

@Injectable()
export class ShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
  ) {}

  // ───────────────────────── queries ─────────────────────────

  async view(id: string, viewer: AuthUser): Promise<ShipmentDto> {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      include: SHIPMENT_INCLUDE,
    });
    if (!s) throw notFound('Shipment');
    if (s.shipperId !== viewer.id && s.trip.carrierId !== viewer.id)
      throw forbidden('This is not your shipment.');
    return toShipment(s, viewer);
  }

  async mine(shipper: AuthUser, statuses?: ShipmentStatus[]) {
    const rows = await this.prisma.shipment.findMany({
      where: {
        shipperId: shipper.id,
        ...(statuses ? { status: { in: statuses } } : {}),
      },
      include: SHIPMENT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((s) => toShipment(s, shipper));
  }

  /** Status history, oldest first. Parties to the shipment only. */
  async events(id: string, viewer: AuthUser) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: {
        shipperId: true,
        trip: { select: { carrierId: true } },
        events: {
          orderBy: { createdAt: 'asc' },
          select: {
            fromStatus: true,
            toStatus: true,
            note: true,
            createdAt: true,
            actor: { select: { role: true } },
          },
        },
      },
    });
    if (!s) throw notFound('Shipment');
    if (s.shipperId !== viewer.id && s.trip.carrierId !== viewer.id) {
      throw forbidden('This is not your shipment.');
    }
    return s.events.map((e) => ({
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      actorRole: e.actor?.role ?? null,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  // ───────────────────────── create ─────────────────────────

  async create(shipper: AuthUser, dto: CreateShipmentDto) {
    const { trip, pickup, drop, priced } = await this.prepare(dto.tripId, dto);
    if (trip.status !== 'OPEN')
      throw invalidState('This trip is no longer taking bookings.');
    const freeKg = trip.capacityKg - trip.bookedKg;
    if (dto.weightKg > freeKg) {
      throw new AppException(
        'CAPACITY_EXCEEDED',
        `This truck has only ${freeKg} kg free.`,
        { availableKg: freeKg },
      );
    }
    const active = await this.prisma.shipment.findFirst({
      where: {
        tripId: trip.id,
        shipperId: shipper.id,
        status: { in: ['REQUESTED', 'ACCEPTED'] },
      },
      select: { id: true },
    });
    if (active) throw this.duplicateActive();

    const id = await this.insertWithReference(async (tx, referenceCode) => {
      const s = await tx.shipment.create({
        data: {
          ...this.details(dto, priced),
          referenceCode,
          tripId: trip.id,
          shipperId: shipper.id,
          pickupStopId: pickup.id,
          dropStopId: drop.id,
        },
        select: { id: true },
      });
      await tx.shipmentEvent.create({
        data: {
          shipmentId: s.id,
          fromStatus: null,
          toStatus: 'REQUESTED',
          actorId: shipper.id,
        },
      });
      return s.id;
    });
    return this.view(id, shipper);
  }

  /**
   * Carrier books space on their own open trip for a customer who is not on
   * WapsiLoad. Skips the request step: capacity is reserved and the shipment
   * starts ACCEPTED, with a delivery code and tracking link for the carrier
   * to pass on.
   */
  async createDirect(tripId: string, carrier: AuthUser, dto: DirectBookingDto) {
    const { trip, pickup, drop, priced } = await this.prepare(tripId, dto);
    if (trip.carrierId !== carrier.id)
      throw forbidden('This is not your trip.');
    if (trip.status !== 'OPEN')
      throw invalidState('Space can only be booked while the trip is open.');

    const partyName = dto.partyName;
    const id = await this.insertWithReference(async (tx, referenceCode) => {
      await this.reserve(
        tx,
        trip.id,
        dto.weightKg,
        'Space can only be booked while the trip is open.',
      );
      const now = new Date();
      const s = await tx.shipment.create({
        data: {
          ...this.details(dto, priced),
          referenceCode,
          tripId: trip.id,
          shipperId: null,
          partyName,
          partyPhone: normalizePhone(dto.partyPhone),
          pickupStopId: pickup.id,
          dropStopId: drop.id,
          status: 'ACCEPTED',
          acceptedAt: now,
          otpCode: otpCode(),
          trackingToken: trackingToken(),
        },
        select: { id: true },
      });
      await tx.shipmentEvent.create({
        data: {
          shipmentId: s.id,
          fromStatus: null,
          toStatus: 'ACCEPTED',
          actorId: carrier.id,
          note: `Booked by the carrier for ${partyName}`.slice(0, 300),
        },
      });
      return s.id;
    });
    return this.view(id, carrier);
  }

  /** Loads the trip, checks the pickup → drop segment and prices it. */
  private async prepare(
    tripId: string,
    dto: { pickupCityId: number; dropCityId: number; weightKg: number },
  ) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { stops: { orderBy: { seq: 'asc' }, include: { city: true } } },
    });
    if (!trip) throw notFound('Trip');

    const pickup = trip.stops.find((s) => s.cityId === dto.pickupCityId);
    const drop = trip.stops.find((s) => s.cityId === dto.dropCityId);
    if (!pickup || !drop || pickup.seq >= drop.seq) {
      throw new AppException(
        'VALIDATION_FAILED',
        'This truck does not pass through these cities in that order.',
        {
          fields: {
            dropCityId: ['must come after pickupCityId on the trip route'],
          },
        },
      );
    }

    // Pricing snapshot (business rules 13–14).
    const segment = trip.stops
      .filter((s) => s.seq >= pickup.seq && s.seq <= drop.seq)
      .map((s) => s.city);
    const q = quote({
      distanceKm: this.pricing.distanceKm(segment),
      weightKg: dto.weightKg,
      ratePerKgPaisa: trip.ratePerKgPaisa,
    });
    const bps = config().commissionBps;
    const c = commission(q.freightPaisa, bps);
    return { trip, pickup, drop, priced: { q, bps, c } };
  }

  private details(
    dto: ShipmentDetailsDto,
    { q, bps, c }: Awaited<ReturnType<ShipmentsService['prepare']>>['priced'],
  ) {
    return {
      weightKg: dto.weightKg,
      goodsCategory: dto.goodsCategory,
      goodsDescription: dto.goodsDescription,
      pickupAddress: dto.pickupAddress,
      dropAddress: dto.dropAddress,
      receiverName: dto.receiverName,
      receiverPhone: normalizePhone(dto.receiverPhone),
      notes: dto.notes ?? null,
      distanceKm: q.distanceKm,
      ratePerKgPaisa: q.ratePerKgPaisa,
      freightPaisa: q.freightPaisa,
      commissionBps: bps,
      commissionPaisa: c.commissionPaisa,
      carrierPayoutPaisa: c.carrierPayoutPaisa,
      fullTruckEstimatePaisa: q.fullTruckEstimatePaisa,
    };
  }

  /** Runs `insert` in a transaction, retrying on the rare reference-code collision. */
  private async insertWithReference(
    insert: (tx: Tx, referenceCode: string) => Promise<string>,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.prisma.$transaction((tx) =>
          insert(tx, referenceCode()),
        );
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002'
        ) {
          const target = JSON.stringify(e.meta?.target ?? '');
          if (target.includes('reference_code')) continue; // rare collision → retry
          throw this.duplicateActive();
        }
        throw e;
      }
    }
    throw new Error('Could not allocate a unique reference code');
  }

  /** Atomically adds kg to an OPEN trip's booked space, or throws. */
  private async reserve(
    tx: Tx,
    tripId: string,
    kg: number,
    closedMessage = 'Space can only be reserved while the trip is open.',
  ) {
    const reserved = await tx.$executeRaw`
      UPDATE trips
         SET booked_kg = booked_kg + ${kg}, updated_at = now()
       WHERE id = ${tripId}::uuid AND status = 'OPEN' AND booked_kg + ${kg} <= capacity_kg`;
    if (reserved > 0) return;
    const trip = await tx.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: { status: true, capacityKg: true, bookedKg: true },
    });
    if (trip.status !== 'OPEN') throw invalidState(closedMessage);
    const availableKg = trip.capacityKg - trip.bookedKg;
    throw new AppException(
      'CAPACITY_EXCEEDED',
      `Not enough free space: ${availableKg} kg available.`,
      { availableKg },
    );
  }

  // ───────────────────────── carrier actions ─────────────────────────

  /** REQUESTED → ACCEPTED with atomic capacity reservation (SYSTEM_ARCHITECTURE.md §4.4). */
  async accept(id: string, carrier: AuthUser) {
    const s = await this.loadForCarrier(id, carrier);
    await this.prisma.$transaction(async (tx) => {
      await this.reserve(
        tx,
        s.tripId,
        s.weightKg,
        'Requests can only be accepted while the trip is open.',
      );
      await this.transition(tx, s.id, ['REQUESTED'], 'ACCEPTED', carrier.id, {
        acceptedAt: new Date(),
        otpCode: otpCode(),
        trackingToken: trackingToken(),
      });
    });
    return this.view(id, carrier);
  }

  async reject(id: string, carrier: AuthUser, reason?: string) {
    await this.loadForCarrier(id, carrier);
    await this.prisma.$transaction((tx) =>
      this.transition(
        tx,
        id,
        ['REQUESTED'],
        'REJECTED',
        carrier.id,
        { closedAt: new Date(), statusReason: reason ?? null },
        reason,
      ),
    );
    return this.view(id, carrier);
  }

  async pickup(id: string, carrier: AuthUser) {
    const s = await this.loadForCarrier(id, carrier);
    if (s.trip.status !== 'OPEN' && s.trip.status !== 'IN_PROGRESS')
      throw invalidState('This trip is closed.');
    await this.prisma.$transaction((tx) =>
      this.transition(tx, id, ['ACCEPTED'], 'PICKED_UP', carrier.id, {
        pickedUpAt: new Date(),
      }),
    );
    return this.view(id, carrier);
  }

  async inTransit(id: string, carrier: AuthUser) {
    await this.loadForCarrier(id, carrier);
    await this.prisma.$transaction((tx) =>
      this.transition(tx, id, ['PICKED_UP'], 'IN_TRANSIT', carrier.id, {
        inTransitAt: new Date(),
      }),
    );
    return this.view(id, carrier);
  }

  // ───────────────────────── shipper actions ─────────────────────────

  /** Shipper cancels before pickup; releases reserved kg if it was ACCEPTED. */
  async cancel(id: string, shipper: AuthUser, reason?: string) {
    await this.cancelAs(id, shipper.id, reason, (s) => {
      if (s.shipperId !== shipper.id)
        throw forbidden('This is not your shipment.');
    });
    return this.view(id, shipper);
  }

  /**
   * Shared by the shipper and the admin panel: REQUESTED/ACCEPTED → CANCELLED,
   * releasing reserved kg when it was accepted. `authorize` runs after the
   * shipment is found and may throw.
   */
  async cancelAs(
    id: string,
    actorId: string,
    reason: string | undefined,
    authorize: (s: { shipperId: string | null }) => void = () => undefined,
    after?: (tx: Tx) => Promise<unknown>,
  ) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: {
        id: true,
        shipperId: true,
        tripId: true,
        weightKg: true,
        status: true,
      },
    });
    if (!s) throw notFound('Shipment');
    authorize(s);
    if (s.status !== 'REQUESTED' && s.status !== 'ACCEPTED') {
      throw invalidState(
        'Only a requested or accepted shipment can be cancelled.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await this.transition(
        tx,
        id,
        [s.status],
        'CANCELLED',
        actorId,
        {
          closedAt: new Date(),
          otpCode: null,
          statusReason: reason ?? null,
        },
        reason,
      );
      if (s.status === 'ACCEPTED') {
        await tx.$executeRaw`
          UPDATE trips SET booked_kg = booked_kg - ${s.weightKg}, updated_at = now()
           WHERE id = ${s.tripId}::uuid AND status IN ('OPEN', 'IN_PROGRESS')`;
      }
      if (after) await after(tx);
    });
  }

  async loadForCarrier(id: string, carrier: AuthUser) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: {
        id: true,
        tripId: true,
        weightKg: true,
        status: true,
        otpCode: true,
        otpFailedAttempts: true,
        otpLockedUntil: true,
        shipperId: true,
        referenceCode: true,
        trip: { select: { carrierId: true, status: true } },
      },
    });
    if (!s) throw notFound('Shipment');
    if (s.trip.carrierId !== carrier.id)
      throw forbidden('This shipment is not on your trip.');
    return s;
  }

  /**
   * Conditional status change + event row. The `status IN from` guard makes
   * concurrent double-submits safe: only one can match.
   */
  async transition(
    tx: Tx,
    id: string,
    from: ShipmentStatus[],
    to: ShipmentStatus,
    actorId: string,
    data: Prisma.ShipmentUpdateManyMutationInput,
    note?: string,
  ) {
    const current = await tx.shipment.findUniqueOrThrow({
      where: { id },
      select: { status: true },
    });
    const n = await tx.shipment.updateMany({
      where: { id, status: { in: from } },
      data: { ...data, status: to },
    });
    if (n.count === 0) {
      const label = (x: ShipmentStatus) => x.toLowerCase().replace('_', ' ');
      throw invalidState(
        `This shipment is ${label(current.status)} and cannot be moved to ${label(to)}.`,
      );
    }
    await tx.shipmentEvent.create({
      data: {
        shipmentId: id,
        fromStatus: current.status,
        toStatus: to,
        actorId,
        note: note ?? null,
      },
    });
  }

  private duplicateActive() {
    return new AppException(
      'ALREADY_EXISTS',
      'You already have an active request on this trip.',
    );
  }
}
