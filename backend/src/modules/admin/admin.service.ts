import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { forbidden, invalidState, notFound } from '../../common/errors';
import { activeLock } from '../../common/mappers';
import { otpCode } from '../../common/utils/codes';
import { toDateString } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { DeliveryService } from '../delivery/delivery.service';
import { ShipmentsService } from '../shipments/shipments.service';
import { TripsService } from '../trips/trips.service';
import {
  AdminAuditQuery,
  AdminShipmentsQuery,
  AdminTripsQuery,
  AdminUsersQuery,
  SetUserStatusDto,
} from './admin.dto';
import { type Page, pageArgs, recordAdminAction } from './audit';

// ---- selects + mappers (admin sees full, unmasked data except OTP codes and password hashes)

const PARTY_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  businessName: true,
  isActive: true,
} as const;

const USER_SELECT = {
  id: true,
  role: true,
  fullName: true,
  phone: true,
  email: true,
  businessName: true,
  isActive: true,
  createdAt: true,
  verifiedAt: true,
  homeCity: { select: { id: true, name: true } },
  _count: { select: { trips: true, shipments: true } },
} satisfies Prisma.UserSelect;

const TRIP_SELECT = {
  id: true,
  status: true,
  truckType: true,
  truckRegNo: true,
  departureDate: true,
  capacityKg: true,
  bookedKg: true,
  ratePerKgPaisa: true,
  driverName: true,
  driverPhone: true,
  cancelReason: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  cancelledAt: true,
  carrier: { select: PARTY_SELECT },
  stops: {
    orderBy: { seq: 'asc' },
    select: { city: { select: { id: true, name: true } } },
  },
  _count: { select: { shipments: true } },
} satisfies Prisma.TripSelect;

const SHIPMENT_SELECT = {
  id: true,
  referenceCode: true,
  status: true,
  weightKg: true,
  goodsCategory: true,
  freightPaisa: true,
  commissionPaisa: true,
  carrierPayoutPaisa: true,
  otpFailedAttempts: true,
  otpLockedUntil: true,
  createdAt: true,
  deliveredAt: true,
  tripId: true,
  partyName: true,
  partyPhone: true,
  shipper: { select: PARTY_SELECT },
  trip: {
    select: {
      truckRegNo: true,
      departureDate: true,
      carrier: { select: PARTY_SELECT },
    },
  },
  pickupStop: { select: { city: { select: { id: true, name: true } } } },
  dropStop: { select: { city: { select: { id: true, name: true } } } },
} satisfies Prisma.ShipmentSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;
type TripRow = Prisma.TripGetPayload<{ select: typeof TRIP_SELECT }>;
type ShipmentRow = Prisma.ShipmentGetPayload<{
  select: typeof SHIPMENT_SELECT;
}>;

function toAdminUser(u: UserRow) {
  return {
    id: u.id,
    role: u.role,
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    businessName: u.businessName,
    homeCity: u.homeCity,
    isActive: u.isActive,
    verified: u.verifiedAt !== null,
    createdAt: u.createdAt.toISOString(),
    tripsCount: u._count.trips,
    shipmentsCount: u._count.shipments,
  };
}

function toAdminTrip(t: TripRow) {
  return {
    id: t.id,
    status: t.status,
    truckType: t.truckType,
    truckRegNo: t.truckRegNo,
    departureDate: toDateString(t.departureDate),
    capacityKg: t.capacityKg,
    bookedKg: t.bookedKg,
    ratePerKgPaisa: t.ratePerKgPaisa,
    driverName: t.driverName,
    driverPhone: t.driverPhone,
    cancelReason: t.cancelReason,
    route: t.stops.map((s) => s.city),
    carrier: t.carrier,
    shipmentsCount: t._count.shipments,
    createdAt: t.createdAt.toISOString(),
    startedAt: t.startedAt?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
  };
}

function toAdminShipment(s: ShipmentRow) {
  return {
    id: s.id,
    referenceCode: s.referenceCode,
    status: s.status,
    weightKg: s.weightKg,
    goodsCategory: s.goodsCategory,
    freightPaisa: s.freightPaisa,
    commissionPaisa: s.commissionPaisa,
    carrierPayoutPaisa: s.carrierPayoutPaisa,
    otpFailedAttempts: s.otpFailedAttempts,
    otpLocked: activeLock(s.otpLockedUntil) !== null,
    otpLockedUntil: activeLock(s.otpLockedUntil),
    pickupCity: s.pickupStop.city,
    dropCity: s.dropStop.city,
    // Direct bookings have no shipper account: show the carrier's customer instead.
    shipper: s.shipper ?? {
      id: null,
      fullName: s.partyName ?? 'Customer',
      businessName: null,
      phone: s.partyPhone ?? '',
    },
    bookedByCarrier: s.shipper === null,
    carrier: s.trip.carrier,
    tripId: s.tripId,
    truckRegNo: s.trip.truckRegNo,
    departureDate: toDateString(s.trip.departureDate),
    createdAt: s.createdAt.toISOString(),
    deliveredAt: s.deliveredAt?.toISOString() ?? null,
  };
}

/** "0300 123" → "300123" so it matches the stored +92300123…; null when there are no digits. */
function phoneFragment(q: string): string | null {
  const digits = q.replace(/\D/g, '');
  if (digits.length < 3) return null;
  return digits.replace(/^(92|0)/, '');
}

const contains = (q: string) => ({ contains: q, mode: 'insensitive' }) as const;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trips: TripsService,
    private readonly shipments: ShipmentsService,
    private readonly delivery: DeliveryService,
  ) {}

  // ------------------------------------------------------------------ users

  async listUsers(
    q: AdminUsersQuery,
  ): Promise<Page<ReturnType<typeof toAdminUser>>> {
    const { page, pageSize, skip, take } = pageArgs(q);
    const and: Prisma.UserWhereInput[] = [];
    if (q.role) and.push({ role: q.role });
    if (q.status) and.push({ isActive: q.status === 'active' });
    if (q.q) {
      const phone = phoneFragment(q.q);
      and.push({
        OR: [
          { fullName: contains(q.q) },
          { businessName: contains(q.q) },
          { email: contains(q.q) },
          ...(phone ? [{ phone: { contains: phone } }] : []),
        ],
      });
    }
    const where: Prisma.UserWhereInput = { AND: and };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: rows.map(toAdminUser), total, page, pageSize };
  }

  async getUser(id: string) {
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });
    if (!u) throw notFound('User');
    const [
      trips,
      shipments,
      earned,
      spent,
      recentTrips,
      recentShipments,
      actions,
    ] = await Promise.all([
      this.prisma.trip.groupBy({
        by: ['status'],
        where: { carrierId: id },
        _count: { _all: true },
      }),
      this.prisma.shipment.groupBy({
        by: ['status'],
        where: { shipperId: id },
        _count: { _all: true },
      }),
      this.prisma.shipment.aggregate({
        where: { trip: { carrierId: id }, status: 'DELIVERED' },
        _sum: { carrierPayoutPaisa: true },
      }),
      this.prisma.shipment.aggregate({
        where: { shipperId: id, status: 'DELIVERED' },
        _sum: { freightPaisa: true },
      }),
      this.prisma.trip.findMany({
        where: { carrierId: id },
        select: TRIP_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.shipment.findMany({
        where: { shipperId: id },
        select: SHIPMENT_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.audit(
        { page: 1, pageSize: 10 },
        { targetType: 'USER', targetId: id },
      ),
    ]);
    return {
      ...toAdminUser(u),
      stats: {
        tripsByStatus: Object.fromEntries(
          trips.map((t) => [t.status, t._count._all]),
        ),
        shipmentsByStatus: Object.fromEntries(
          shipments.map((s) => [s.status, s._count._all]),
        ),
        earnedPaisa: earned._sum.carrierPayoutPaisa ?? 0,
        spentPaisa: spent._sum.freightPaisa ?? 0,
      },
      recentTrips: recentTrips.map(toAdminTrip),
      recentShipments: recentShipments.map(toAdminShipment),
      actions: actions.items,
    };
  }

  /**
   * Suspend or reactivate. Suspension takes effect on the user's next request
   * (the auth guard checks `is_active` every time) and blocks login.
   * Admins cannot change themselves or other admins.
   */
  async setUserStatus(id: string, admin: AuthUser, dto: SetUserStatusDto) {
    if (id === admin.id)
      throw forbidden('You cannot change your own account status.');
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (!target) throw notFound('User');
    if (target.role === 'ADMIN')
      throw forbidden('Admin accounts cannot be suspended from the panel.');
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.user.updateMany({
        where: { id, isActive: !dto.isActive },
        data: { isActive: dto.isActive },
      });
      if (n.count === 0)
        throw invalidState(
          dto.isActive
            ? 'This account is already active.'
            : 'This account is already suspended.',
        );
      await recordAdminAction(
        tx,
        admin.id,
        dto.isActive ? 'USER_REACTIVATED' : 'USER_SUSPENDED',
        'USER',
        id,
        dto.reason,
      );
    });
    return this.getUser(id);
  }

  // ------------------------------------------------------------------ trips

  async listTrips(
    q: AdminTripsQuery,
  ): Promise<Page<ReturnType<typeof toAdminTrip>>> {
    const { page, pageSize, skip, take } = pageArgs(q);
    const and: Prisma.TripWhereInput[] = [];
    if (q.status) and.push({ status: q.status });
    if (q.q) {
      const phone = phoneFragment(q.q);
      and.push({
        OR: [
          { truckRegNo: contains(q.q) },
          { carrier: { fullName: contains(q.q) } },
          { carrier: { businessName: contains(q.q) } },
          { stops: { some: { city: { name: contains(q.q) } } } },
          ...(phone ? [{ carrier: { phone: { contains: phone } } }] : []),
        ],
      });
    }
    const where: Prisma.TripWhereInput = { AND: and };
    const [rows, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        select: TRIP_SELECT,
        orderBy: [{ departureDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      this.prisma.trip.count({ where }),
    ]);
    return { items: rows.map(toAdminTrip), total, page, pageSize };
  }

  async getTrip(id: string) {
    const t = await this.prisma.trip.findUnique({
      where: { id },
      select: {
        ...TRIP_SELECT,
        checkIns: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            note: true,
            createdAt: true,
            city: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!t) throw notFound('Trip');
    const [shipments, actions] = await Promise.all([
      this.prisma.shipment.findMany({
        where: { tripId: id },
        select: SHIPMENT_SELECT,
        orderBy: { createdAt: 'asc' },
      }),
      this.audit(
        { page: 1, pageSize: 10 },
        { targetType: 'TRIP', targetId: id },
      ),
    ]);
    return {
      ...toAdminTrip(t),
      checkIns: t.checkIns.map((c) => ({
        id: c.id,
        city: c.city,
        note: c.note,
        createdAt: c.createdAt.toISOString(),
      })),
      shipments: shipments.map(toAdminShipment),
      actions: actions.items,
    };
  }

  async cancelTrip(id: string, admin: AuthUser, reason: string) {
    const exists = await this.prisma.trip.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw notFound('Trip');
    await this.trips.cancelAs(id, admin.id, reason, 'admin', (tx) =>
      recordAdminAction(tx, admin.id, 'TRIP_CANCELLED', 'TRIP', id, reason),
    );
    return this.getTrip(id);
  }

  // -------------------------------------------------------------- shipments

  async listShipments(
    q: AdminShipmentsQuery,
  ): Promise<Page<ReturnType<typeof toAdminShipment>>> {
    const { page, pageSize, skip, take } = pageArgs(q);
    const and: Prisma.ShipmentWhereInput[] = [];
    if (q.status) and.push({ status: q.status });
    const now = new Date();
    if (q.otpLocked === 'true') and.push({ otpLockedUntil: { gt: now } });
    if (q.otpLocked === 'false')
      and.push({
        OR: [{ otpLockedUntil: null }, { otpLockedUntil: { lte: now } }],
      });
    if (q.q) {
      const phone = phoneFragment(q.q);
      and.push({
        OR: [
          { referenceCode: contains(q.q) },
          { receiverName: contains(q.q) },
          { shipper: { fullName: contains(q.q) } },
          { shipper: { businessName: contains(q.q) } },
          { partyName: contains(q.q) },
          { trip: { carrier: { fullName: contains(q.q) } } },
          { trip: { truckRegNo: contains(q.q) } },
          ...(phone
            ? [
                { shipper: { phone: { contains: phone } } },
                { partyPhone: { contains: phone } },
                { receiverPhone: { contains: phone } },
              ]
            : []),
        ],
      });
    }
    const where: Prisma.ShipmentWhereInput = { AND: and };
    const [rows, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        select: SHIPMENT_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.shipment.count({ where }),
    ]);
    return { items: rows.map(toAdminShipment), total, page, pageSize };
  }

  async getShipment(id: string) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: {
        ...SHIPMENT_SELECT,
        goodsDescription: true,
        pickupAddress: true,
        dropAddress: true,
        receiverName: true,
        receiverPhone: true,
        notes: true,
        statusReason: true,
        distanceKm: true,
        ratePerKgPaisa: true,
        commissionBps: true,
        fullTruckEstimatePaisa: true,
        trackingToken: true,
        acceptedAt: true,
        pickedUpAt: true,
        inTransitAt: true,
        closedAt: true,
        proof: { select: { createdAt: true, sizeBytes: true, mimeType: true } },
        events: {
          orderBy: { createdAt: 'asc' },
          select: {
            fromStatus: true,
            toStatus: true,
            note: true,
            createdAt: true,
            actor: { select: { id: true, fullName: true, role: true } },
          },
        },
      },
    });
    if (!s) throw notFound('Shipment');
    const actions = await this.audit(
      { page: 1, pageSize: 10 },
      { targetType: 'SHIPMENT', targetId: id },
    );
    const iso = (d: Date | null) => d?.toISOString() ?? null;
    return {
      ...toAdminShipment(s),
      goodsDescription: s.goodsDescription,
      pickupAddress: s.pickupAddress,
      dropAddress: s.dropAddress,
      receiverName: s.receiverName,
      receiverPhone: s.receiverPhone,
      notes: s.notes,
      statusReason: s.statusReason,
      distanceKm: s.distanceKm,
      ratePerKgPaisa: s.ratePerKgPaisa,
      commissionBps: s.commissionBps,
      fullTruckEstimatePaisa: s.fullTruckEstimatePaisa,
      trackingToken: s.trackingToken,
      acceptedAt: iso(s.acceptedAt),
      pickedUpAt: iso(s.pickedUpAt),
      inTransitAt: iso(s.inTransitAt),
      closedAt: iso(s.closedAt),
      proof: s.proof
        ? {
            uploadedAt: s.proof.createdAt.toISOString(),
            sizeBytes: s.proof.sizeBytes,
            mimeType: s.proof.mimeType,
          }
        : null,
      events: s.events.map((e) => ({
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        note: e.note,
        createdAt: e.createdAt.toISOString(),
        actor: e.actor,
      })),
      actions: actions.items,
    };
  }

  async cancelShipment(id: string, admin: AuthUser, reason: string) {
    await this.shipments.cancelAs(
      id,
      admin.id,
      `Cancelled by WapsiLoad support: ${reason}`.slice(0, 300),
      'admin',
      undefined,
      (tx) =>
        recordAdminAction(
          tx,
          admin.id,
          'SHIPMENT_CANCELLED',
          'SHIPMENT',
          id,
          reason,
        ),
    );
    return this.getShipment(id);
  }

  /**
   * Issues a new delivery code and clears the attempt counter, unlocking a
   * shipment after 5 wrong codes. The shipper sees the new code in their app;
   * the admin never sees it.
   */
  async resetOtp(id: string, admin: AuthUser, reason: string) {
    const exists = await this.prisma.shipment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw notFound('Shipment');
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.shipment.updateMany({
        where: { id, status: { in: ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'] } },
        data: {
          otpCode: otpCode(),
          otpFailedAttempts: 0,
          otpLockedUntil: null,
        },
      });
      if (n.count === 0)
        throw invalidState(
          'A new code can only be issued while the shipment is accepted or on the way.',
        );
      await recordAdminAction(
        tx,
        admin.id,
        'SHIPMENT_OTP_RESET',
        'SHIPMENT',
        id,
        reason,
      );
    });
    return this.getShipment(id);
  }

  shipmentProof(id: string) {
    return this.delivery.proofForAdmin(id);
  }

  // ------------------------------------------------------------------ audit

  async audit(
    q: AdminAuditQuery,
    target?: {
      targetType: 'USER' | 'TRIP' | 'SHIPMENT' | 'PAYMENT';
      targetId: string;
    },
  ) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const where: Prisma.AdminActionWhereInput = target
      ? { targetType: target.targetType, targetId: target.targetId }
      : q.targetType
        ? { targetType: q.targetType }
        : {};
    const [rows, total] = await Promise.all([
      this.prisma.adminAction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          reason: true,
          createdAt: true,
          admin: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.adminAction.count({ where }),
    ]);
    const labels = await this.targetLabels(rows);
    return {
      items: rows.map((r) => ({
        id: r.id,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        targetLabel: labels.get(r.targetId) ?? null,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
        admin: r.admin,
      })),
      total,
      page,
      pageSize,
    };
  }

  /** Human label for each audit target: user name, trip plate + route, shipment reference. */
  private async targetLabels(
    rows: { targetType: string; targetId: string }[],
  ): Promise<Map<string, string>> {
    const ids = (type: string) => [
      ...new Set(
        rows.filter((r) => r.targetType === type).map((r) => r.targetId),
      ),
    ];
    const [users, trips, shipments, payments] = await Promise.all([
      ids('USER').length
        ? this.prisma.user.findMany({
            where: { id: { in: ids('USER') } },
            select: { id: true, fullName: true },
          })
        : [],
      ids('TRIP').length
        ? this.prisma.trip.findMany({
            where: { id: { in: ids('TRIP') } },
            select: {
              id: true,
              truckRegNo: true,
              stops: {
                orderBy: { seq: 'asc' },
                select: { city: { select: { name: true } } },
              },
            },
          })
        : [],
      ids('SHIPMENT').length
        ? this.prisma.shipment.findMany({
            where: { id: { in: ids('SHIPMENT') } },
            select: { id: true, referenceCode: true },
          })
        : [],
      ids('PAYMENT').length
        ? this.prisma.carrierPayment.findMany({
            where: { id: { in: ids('PAYMENT') } },
            select: {
              id: true,
              amountPaisa: true,
              transactionRef: true,
              carrier: { select: { fullName: true } },
            },
          })
        : [],
    ]);
    const out = new Map<string, string>();
    for (const u of users) out.set(u.id, u.fullName);
    for (const t of trips) {
      const route = t.stops.map((s) => s.city.name);
      out.set(
        t.id,
        `${t.truckRegNo} · ${route[0]} → ${route[route.length - 1]}`,
      );
    }
    for (const s of shipments) out.set(s.id, s.referenceCode);
    for (const p of payments)
      out.set(
        p.id,
        `Rs ${Math.round(p.amountPaisa / 100).toLocaleString('en-PK')} · ${p.transactionRef} · ${p.carrier.fullName}`,
      );
    return out;
  }
}
