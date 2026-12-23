import { Injectable } from '@nestjs/common';
import { ShipmentStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  forbidden,
  invalidState,
  notFound,
  validationFailed,
} from '../../common/errors';
import { CITY_SELECT, toCity } from '../../common/mappers';
import { toDateString } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationsService,
  type NotificationInput,
} from '../notifications/notifications.service';
import { bulkTransition } from '../shipments/shipment-events';

/** A shipment whose truck's check-ins its shipper and tracking link may see. */
const LIVE_STATUSES: ShipmentStatus[] = [
  'ACCEPTED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
];

@Injectable()
export class TrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Carrier check-in; trip must be IN_PROGRESS. PICKED_UP shipments move to IN_TRANSIT. */
  async checkIn(
    tripId: string,
    carrier: AuthUser,
    cityId: number,
    note?: string,
    latitude?: number,
    longitude?: number,
  ) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { carrierId: true, status: true },
    });
    if (!trip) throw notFound('Trip');
    if (trip.carrierId !== carrier.id)
      throw forbidden('This is not your trip.');
    if (trip.status !== 'IN_PROGRESS')
      throw invalidState('Start the trip before checking in.');
    const city = await this.prisma.city.findUnique({
      where: { id: cityId },
      select: { id: true },
    });
    if (!city) throw validationFailed('cityId', 'Unknown city.');

    const created = await this.prisma.$transaction(async (tx) => {
      const c = await tx.tripCheckIn.create({
        data: {
          tripId,
          cityId,
          note: note ?? null,
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          createdById: carrier.id,
        },
        include: { city: { select: CITY_SELECT } },
      });
      await bulkTransition(
        tx,
        tripId,
        'PICKED_UP',
        'IN_TRANSIT',
        carrier.id,
        'First check-in',
        { inTransitAt: new Date() },
      );
      const onBoard = await tx.shipment.findMany({
        where: { tripId, status: 'IN_TRANSIT', shipperId: { not: null } },
        select: { id: true, shipperId: true, referenceCode: true },
      });
      await this.notifications.createMany(
        onBoard.map((s): NotificationInput => ({
          userId: s.shipperId!,
          shipmentId: s.id,
          kind: 'SHIPMENT_CHECK_IN',
          title: `${s.referenceCode} reached ${c.city.name}`,
          body: note
            ? `The driver says: ${note}`
            : `The driver checked in at ${c.city.name} with your goods on board.`,
          link: `/app/shipments/${s.id}`,
        })),
        tx,
      );
      return c;
    });
    return {
      id: created.id,
      city: toCity(created.city),
      note: created.note,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async listCheckIns(tripId: string, viewer: AuthUser) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { carrierId: true },
    });
    if (!trip) throw notFound('Trip');
    if (trip.carrierId !== viewer.id) {
      // Only shippers whose booking on this truck was accepted (or is on the way / delivered).
      const hasShipment = await this.prisma.shipment.count({
        where: { tripId, shipperId: viewer.id, status: { in: LIVE_STATUSES } },
      });
      if (viewer.role !== 'SHIPPER' || hasShipment === 0)
        throw forbidden('You cannot see check-ins for this trip.');
    }
    const rows = await this.prisma.tripCheckIn.findMany({
      where: { tripId },
      include: { city: { select: CITY_SELECT } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((c) => ({
      id: c.id,
      city: toCity(c.city),
      note: c.note,
      createdAt: c.createdAt.toISOString(),
    }));
  }

  /** Public projection — never phone numbers, OTP, addresses or prices. */
  async view(token: string) {
    const s = await this.prisma.shipment.findUnique({
      where: { trackingToken: token },
      select: {
        referenceCode: true,
        status: true,
        pickupStopId: true,
        dropStopId: true,
        deliveredAt: true,
        tripId: true,
        proof: { select: { id: true } },
        events: {
          select: { toStatus: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        trip: {
          select: {
            truckType: true,
            departureDate: true,
            carrier: { select: { fullName: true } },
            stops: {
              orderBy: { seq: 'asc' },
              include: { city: { select: CITY_SELECT } },
            },
          },
        },
      },
    });
    if (!s) throw notFound('Tracking link');

    // The truck's live check-ins from the start of the trip, once this load is
    // booked; after delivery the list stops at the delivery time.
    const checkIns = LIVE_STATUSES.includes(s.status)
      ? await this.prisma.tripCheckIn.findMany({
          where: {
            tripId: s.tripId,
            ...(s.deliveredAt ? { createdAt: { lte: s.deliveredAt } } : {}),
          },
          include: { city: { select: CITY_SELECT } },
          orderBy: { createdAt: 'desc' },
        })
      : [];

    return {
      referenceCode: s.referenceCode,
      status: s.status,
      route: s.trip.stops.map((st) => ({
        city: toCity(st.city),
        seq: st.seq,
        isPickup: st.id === s.pickupStopId,
        isDrop: st.id === s.dropStopId,
      })),
      timeline: s.events.map((e) => ({
        status: e.toStatus,
        at: e.createdAt.toISOString(),
      })),
      checkIns: checkIns.map((c) => ({
        city: toCity(c.city),
        note: c.note,
        at: c.createdAt.toISOString(),
      })),
      carrierFirstName: s.trip.carrier.fullName.split(/\s+/)[0],
      truckType: s.trip.truckType,
      departureDate: toDateString(s.trip.departureDate),
      deliveredAt: s.deliveredAt?.toISOString() ?? null,
      hasProof: s.proof !== null,
    };
  }
}
