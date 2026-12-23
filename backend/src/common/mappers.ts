/**
 * Prisma rows → API_CONTRACT.md §1 shapes. Nullable fields are always present.
 */
import { Prisma, ShipmentStatus, User as UserRow } from '@prisma/client';
import type { AuthUser } from './decorators/current-user.decorator';
import { toDateString } from './utils/dates';

export const CITY_SELECT = {
  id: true,
  name: true,
  nameUr: true,
  province: true,
  latitude: true,
  longitude: true,
} as const;
type CityRow = Prisma.CityGetPayload<{ select: typeof CITY_SELECT }>;

export const toCity = (c: CityRow) => ({
  id: c.id,
  name: c.name,
  nameUr: c.nameUr,
  province: c.province,
  latitude: Number(c.latitude),
  longitude: Number(c.longitude),
});

/** Columns behind the trust signals shown next to a name. */
export const TRUST_SELECT = {
  verifiedAt: true,
  ratingSum: true,
  ratingCount: true,
} as const;

/** Verified badge and average rating (one decimal, null before the first review). */
export const trustOf = (u: {
  verifiedAt: Date | null;
  ratingSum: number;
  ratingCount: number;
}) => ({
  verified: u.verifiedAt !== null,
  ratingAvg: u.ratingCount
    ? Math.round((u.ratingSum / u.ratingCount) * 10) / 10
    : null,
  ratingCount: u.ratingCount,
});

export const toUser = (u: UserRow) => ({
  id: u.id,
  role: u.role,
  fullName: u.fullName,
  phone: u.phone,
  businessName: u.businessName,
  email: u.email,
  homeCityId: u.homeCityId,
  ...trustOf(u),
  createdAt: u.createdAt.toISOString(),
});

export const STOPS_INCLUDE = {
  orderBy: { seq: 'asc' },
  include: { city: { select: CITY_SELECT } },
} as const satisfies Prisma.Trip$stopsArgs;

type StopRow = Prisma.TripStopGetPayload<{
  include: { city: { select: typeof CITY_SELECT } };
}>;
export const toStop = (s: StopRow) => ({
  id: s.id,
  seq: s.seq,
  city: toCity(s.city),
});

/** "LES-1234" → "LES-••34" */
export const maskReg = (reg: string) =>
  reg.length <= 4 ? '••' : `${reg.slice(0, reg.length - 4)}••${reg.slice(-2)}`;

export const TRIP_INCLUDE = {
  stops: STOPS_INCLUDE,
  carrier: {
    select: { id: true, fullName: true, businessName: true, ...TRUST_SELECT },
  },
} as const satisfies Prisma.TripInclude;
export type TripRow = Prisma.TripGetPayload<{ include: typeof TRIP_INCLUDE }>;

export interface TripExtras {
  completedTrips: number;
  pendingKg: number;
}

export function toTrip(
  t: TripRow,
  viewer: AuthUser | null,
  extras: TripExtras,
) {
  const isOwner = viewer?.id === t.carrierId;
  return {
    id: t.id,
    status: t.status,
    departureDate: toDateString(t.departureDate),
    stops: t.stops.map(toStop),
    truckType: t.truckType,
    truckRegNo: isOwner ? t.truckRegNo : maskReg(t.truckRegNo),
    capacityKg: t.capacityKg,
    bookedKg: t.bookedKg,
    pendingKg: isOwner ? extras.pendingKg : 0,
    freeKg: t.capacityKg - t.bookedKg,
    ratePerKgPaisa: t.ratePerKgPaisa,
    driverName: isOwner ? t.driverName : null,
    driverPhone: isOwner ? t.driverPhone : null,
    notes: t.notes,
    carrier: {
      id: t.carrier.id,
      fullName: t.carrier.fullName,
      businessName: t.carrier.businessName,
      completedTrips: extras.completedTrips,
      ...trustOf(t.carrier),
    },
    createdAt: t.createdAt.toISOString(),
  };
}
export type TripDto = ReturnType<typeof toTrip>;

const PARTY_SELECT = {
  id: true,
  fullName: true,
  businessName: true,
  phone: true,
  ...TRUST_SELECT,
} as const;

export const SHIPMENT_INCLUDE = {
  trip: {
    select: {
      id: true,
      status: true,
      departureDate: true,
      truckType: true,
      truckRegNo: true,
      carrierId: true,
      stops: STOPS_INCLUDE,
      carrier: { select: PARTY_SELECT },
      checkIns: {
        take: 1,
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true, note: true, city: { select: CITY_SELECT } },
      },
    },
  },
  pickupStop: { include: { city: { select: CITY_SELECT } } },
  dropStop: { include: { city: { select: CITY_SELECT } } },
  shipper: { select: PARTY_SELECT },
  proof: { select: { id: true } },
  reviews: { select: { authorId: true, rating: true, comment: true } },
} as const satisfies Prisma.ShipmentInclude;
export type ShipmentRow = Prisma.ShipmentGetPayload<{
  include: typeof SHIPMENT_INCLUDE;
}>;

/** Statuses from which the counter-party's phone is revealed. */
const CONTACT_VISIBLE: ShipmentStatus[] = [
  'ACCEPTED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
];
/** Statuses in which the shipper sees the delivery OTP. */
const OTP_VISIBLE: ShipmentStatus[] = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'];
/** Statuses in which the parties see the truck's latest check-in. */
const LIVE: ShipmentStatus[] = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'];

/** ISO time of an active delivery-code lock, or null when unlocked/expired. */
export const activeLock = (until: Date | null, now = new Date()) =>
  until && until > now ? until.toISOString() : null;

export function toShipment(s: ShipmentRow, viewer: AuthUser) {
  const isShipper = s.shipperId !== null && viewer.id === s.shipperId;
  const isCarrier = viewer.id === s.trip.carrierId;
  /** Booked by the carrier for an off-platform customer: the carrier holds the code. */
  const direct = s.shipperId === null;
  const lastCheckIn = LIVE.includes(s.status) ? s.trip.checkIns[0] : undefined;
  const contact = CONTACT_VISIBLE.includes(s.status);
  const party = (p: {
    id: string;
    fullName: string;
    businessName: string | null;
    phone: string;
    verifiedAt: Date | null;
    ratingSum: number;
    ratingCount: number;
  }) => ({
    id: p.id,
    fullName: p.fullName,
    businessName: p.businessName,
    phone: contact || p.id === viewer.id ? p.phone : null,
    ...trustOf(p),
  });
  const mine = s.reviews.find((r) => r.authorId === viewer.id);
  return {
    id: s.id,
    referenceCode: s.referenceCode,
    status: s.status,
    trip: {
      id: s.trip.id,
      status: s.trip.status,
      departureDate: toDateString(s.trip.departureDate),
      stops: s.trip.stops.map(toStop),
      truckType: s.trip.truckType,
      truckRegNo:
        isCarrier || contact ? s.trip.truckRegNo : maskReg(s.trip.truckRegNo),
    },
    pickupStop: toStop(s.pickupStop),
    dropStop: toStop(s.dropStop),
    weightKg: s.weightKg,
    goodsCategory: s.goodsCategory,
    goodsDescription: s.goodsDescription,
    pickupAddress: s.pickupAddress,
    dropAddress: s.dropAddress,
    receiverName: s.receiverName,
    receiverPhone: s.receiverPhone,
    notes: s.notes,
    pricing: {
      distanceKm: s.distanceKm,
      ratePerKgPaisa: s.ratePerKgPaisa,
      freightPaisa: s.freightPaisa,
      commissionBps: s.commissionBps,
      commissionPaisa: s.commissionPaisa,
      carrierPayoutPaisa: s.carrierPayoutPaisa,
      fullTruckEstimatePaisa: s.fullTruckEstimatePaisa,
      savingPaisa: Math.max(0, s.fullTruckEstimatePaisa - s.freightPaisa),
    },
    shipper: s.shipper
      ? party(s.shipper)
      : {
          id: null,
          fullName: s.partyName ?? 'Customer',
          businessName: null,
          phone: isCarrier ? s.partyPhone : null,
          verified: false,
          ratingAvg: null,
          ratingCount: 0,
        },
    carrier: party(s.trip.carrier),
    bookedByCarrier: direct,
    otpCode:
      (isShipper || (direct && isCarrier)) && OTP_VISIBLE.includes(s.status)
        ? s.otpCode
        : null,
    deliveryLockedUntil: OTP_VISIBLE.includes(s.status)
      ? activeLock(s.otpLockedUntil)
      : null,
    lastCheckIn: lastCheckIn
      ? {
          city: toCity(lastCheckIn.city),
          note: lastCheckIn.note,
          createdAt: lastCheckIn.createdAt.toISOString(),
        }
      : null,
    trackingToken: isShipper || isCarrier ? s.trackingToken : null,
    hasDeliveryProof: s.proof !== null,
    /** The viewer's own review of the other side, once written. */
    myReview: mine ? { rating: mine.rating, comment: mine.comment } : null,
    canReview:
      s.status === 'DELIVERED' && !direct && !mine && (isShipper || isCarrier),
    freightPaidAt: s.freightPaidAt?.toISOString() ?? null,
    statusReason: s.statusReason,
    createdAt: s.createdAt.toISOString(),
    acceptedAt: s.acceptedAt?.toISOString() ?? null,
    pickedUpAt: s.pickedUpAt?.toISOString() ?? null,
    inTransitAt: s.inTransitAt?.toISOString() ?? null,
    deliveredAt: s.deliveredAt?.toISOString() ?? null,
    closedAt: s.closedAt?.toISOString() ?? null,
  };
}
export type ShipmentDto = ReturnType<typeof toShipment>;
