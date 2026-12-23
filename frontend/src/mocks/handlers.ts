// TEMPORARY MOCK API — an in-memory implementation of docs/API_CONTRACT.md for frontend
// development (VITE_ENABLE_MSW=true) and tests. Not used in production builds.
import { http as rest, HttpResponse, type JsonBodyType } from 'msw'
import type {
  City,
  CheckIn,
  AppNotification,
  Quote,
  Role,
  RouteAlert,
  Shipment,
  ShipmentStatus,
  SupportTicket,
  Trip,
  TripStop,
  TruckType,
  User,
} from '@/types/api'
import { CITIES } from './data'

// '*' matches any origin, so the same handlers work in the browser worker and in Node tests.
const API = '*/api'
const PER_KM: Record<TruckType, number> = {
  SHEHZORE: 70,
  MAZDA: 110,
  SIX_WHEELER: 160,
  TEN_WHEELER: 220,
  TRAILER_22_WHEELER: 300,
}
const PAYLOAD: Record<TruckType, number> = {
  SHEHZORE: 1500,
  MAZDA: 5000,
  SIX_WHEELER: 10000,
  TEN_WHEELER: 18000,
  TRAILER_22_WHEELER: 35000,
}
const TYPES = Object.keys(PAYLOAD) as TruckType[]

/** Ratings are worked out from `db.reviews`, never stored. */
interface DbUser extends Omit<User, 'ratingAvg' | 'ratingCount'> {
  password: string
}
interface DbReview {
  id: string
  shipmentId: string
  authorId: string
  subjectId: string
  rating: number
  comment: string | null
  createdAt: string
}
interface DbTrip extends Omit<Trip, 'pendingKg' | 'freeKg' | 'carrier'> {
  carrierId: string
}
interface DbShipment extends Omit<
  Shipment,
  | 'trip'
  | 'shipper'
  | 'carrier'
  | 'pickupStop'
  | 'dropStop'
  | 'bookedByCarrier'
  | 'deliveryLockedUntil'
  | 'lastCheckIn'
  | 'myReview'
  | 'canReview'
> {
  tripId: string
  /** null = direct booking by the carrier for `party`. */
  shipperId: string | null
  party: { name: string; phone: string } | null
  pickupStopId: string
  dropStopId: string
  otpAttempts: number
  lockedUntil: string | null
  events: { status: ShipmentStatus; at: string }[]
}

const LOCK_MS = 30 * 60_000
const activeLock = (s: DbShipment) =>
  s.lockedUntil && new Date(s.lockedUntil).getTime() > Date.now() ? s.lockedUntil : null

const now = () => new Date().toISOString()
const uid = () => crypto.randomUUID()
const city = (id: number) => CITIES.find((c) => c.id === id) as City
const dateIn = (days: number) => {
  const d = new Date(Date.now() + days * 86400000)
  return d.toISOString().slice(0, 10)
}

const db = {
  users: [] as DbUser[],
  trips: [] as DbTrip[],
  shipments: [] as DbShipment[],
  checkIns: new Map<string, CheckIn[]>(),
  notifications: [] as (AppNotification & { userId: string })[],
  reviews: [] as DbReview[],
  routeAlerts: [] as (RouteAlert & { userId: string })[],
  tickets: [] as (SupportTicket & { userId: string })[],
  session: null as string | null,
}

function seed() {
  const carrier: DbUser = {
    id: uid(),
    role: 'CARRIER',
    fullName: 'Imran Khan',
    phone: '+923001112222',
    businessName: 'Imran Goods Transport',
    createdAt: now(),
    email: null,
    homeCityId: null,
    verified: false,
    password: 'demo1234',
  }
  const shipper: DbUser = {
    id: uid(),
    role: 'SHIPPER',
    fullName: 'Ayesha Malik',
    phone: '+923003334444',
    businessName: 'Malik Textiles',
    createdAt: now(),
    email: null,
    homeCityId: null,
    verified: false,
    password: 'demo1234',
  }
  db.users.push(carrier, shipper)
  const mk = (
    cities: number[],
    days: number,
    type: TruckType,
    cap: number,
    rate: number,
    booked = 0,
  ): DbTrip => ({
    id: uid(),
    status: 'OPEN',
    departureDate: dateIn(days),
    stops: cities.map((c, i) => ({ id: uid(), seq: i, city: city(c) })),
    truckType: type,
    truckRegNo: 'LES-' + (1000 + Math.floor(Math.random() * 8999)),
    capacityKg: cap,
    bookedKg: booked,
    ratePerKgPaisa: rate,
    driverName: 'Rashid',
    driverPhone: '+923005556666',
    notes: 'Covered truck, loading help available.',
    carrierId: carrier.id,
    createdAt: now(),
  })
  db.trips.push(
    mk([10, 7, 4, 1], 2, 'TRAILER_22_WHEELER', 12000, 650, 4200),
    mk([1, 7, 10], 3, 'TEN_WHEELER', 8000, 900),
    mk([13, 10, 7, 1], 4, 'MAZDA', 3000, 1400, 800),
  )
}
seed()

// Keep the mock login across page reloads (mock only; the real API uses an httpOnly cookie).
const SESSION_KEY = 'wapsiload-mock-session'
const store = typeof sessionStorage === 'undefined' ? null : sessionStorage
function setSession(user: DbUser | null) {
  db.session = user?.id ?? null
  if (user) store?.setItem(SESSION_KEY, user.phone)
  else store?.removeItem(SESSION_KEY)
}
const me = () => {
  if (!db.session && store?.getItem(SESSION_KEY))
    db.session = db.users.find((u) => u.phone === store.getItem(SESSION_KEY))?.id ?? null
  return db.users.find((u) => u.id === db.session) ?? null
}
const trustOf = (u: DbUser) => {
  const got = db.reviews.filter((x) => x.subjectId === u.id)
  return {
    verified: u.verified,
    ratingAvg: got.length ? got.reduce((a, x) => a + x.rating, 0) / got.length : null,
    ratingCount: got.length,
  }
}
const NO_TRUST = { verified: false, ratingAvg: null, ratingCount: 0 }
const nameOf = (u: DbUser) => u.businessName ?? u.fullName
const publicUser = (u: DbUser): User => ({
  ...trustOf(u),
  email: u.email,
  homeCityId: u.homeCityId,
  id: u.id,
  role: u.role,
  fullName: u.fullName,
  phone: u.phone,
  businessName: u.businessName,
  createdAt: u.createdAt,
})

function lockedErr(until: string) {
  const mins = Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 60_000))
  return err(
    423,
    'OTP_LOCKED',
    `Too many wrong codes. Delivery is locked for ${mins} min. Ask the shipper to confirm the code.`,
    { lockedUntil: until, retryAfterSeconds: mins * 60 },
  )
}

function err(statusCode: number, code: string, message: string, details?: Record<string, unknown>) {
  return HttpResponse.json(
    { statusCode, code, message, ...(details ? { details } : {}) } as JsonBodyType,
    { status: statusCode },
  )
}

function haversine(a: City, b: City) {
  const r = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(r(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(r(a.latitude)) *
      Math.cos(r(b.latitude)) *
      Math.sin(r(b.longitude - a.longitude) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
function distance(cities: City[]) {
  let km = 0
  for (let i = 1; i < cities.length; i++) km += haversine(cities[i - 1], cities[i]) * 1.2
  return Math.round(km)
}
function quoteFor(trip: DbTrip, pickupSeq: number, dropSeq: number, weightKg: number): Quote {
  const km = distance(trip.stops.slice(pickupSeq, dropSeq + 1).map((s) => s.city))
  const fullType = TYPES.find((t) => PAYLOAD[t] >= weightKg) ?? 'TRAILER_22_WHEELER'
  const freight = weightKg * trip.ratePerKgPaisa
  const full = km * PER_KM[fullType] * 100
  return {
    distanceKm: km,
    weightKg,
    ratePerKgPaisa: trip.ratePerKgPaisa,
    freightPaisa: freight,
    fullTruckType: fullType,
    fullTruckEstimatePaisa: full,
    savingPaisa: Math.max(0, full - freight),
  }
}

function toTrip(t: DbTrip, viewer: DbUser | null): Trip {
  const owner = viewer?.id === t.carrierId
  const carrier = db.users.find((u) => u.id === t.carrierId)!
  const pendingKg = db.shipments
    .filter((s) => s.tripId === t.id && s.status === 'REQUESTED')
    .reduce((a, s) => a + s.weightKg, 0)
  return {
    ...t,
    truckRegNo: owner ? t.truckRegNo : t.truckRegNo.slice(0, 4) + '••' + t.truckRegNo.slice(-2),
    driverName: owner ? t.driverName : null,
    driverPhone: owner ? t.driverPhone : null,
    pendingKg: owner ? pendingKg : 0,
    freeKg: t.capacityKg - t.bookedKg,
    carrier: {
      id: carrier.id,
      fullName: carrier.fullName,
      businessName: carrier.businessName,
      ...trustOf(carrier),
      completedTrips:
        db.trips.filter((x) => x.carrierId === carrier.id && x.status === 'COMPLETED').length + 14,
    },
  }
}

function toShipment(s: DbShipment, viewer: DbUser | null): Shipment {
  const trip = db.trips.find((t) => t.id === s.tripId)!
  const shipper = db.users.find((u) => u.id === s.shipperId)
  const carrier = db.users.find((u) => u.id === trip.carrierId)!
  const revealed = !['REQUESTED', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(s.status)
  const isShipper = s.shipperId !== null && viewer?.id === s.shipperId
  const isCarrier = viewer?.id === trip.carrierId
  const live = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(s.status)
  const mine = db.reviews.find((x) => x.shipmentId === s.id && x.authorId === viewer?.id)
  const last = live ? db.checkIns.get(trip.id)?.[0] : undefined
  const stop = (id: string) => trip.stops.find((x) => x.id === id) as TripStop
  const {
    otpAttempts: _a,
    events: _e,
    tripId: _t,
    shipperId: _s,
    party,
    lockedUntil: _l,
    pickupStopId,
    dropStopId,
    ...rest
  } = s
  return {
    ...rest,
    bookedByCarrier: s.shipperId === null,
    otpCode: (isShipper || (party && isCarrier)) && live ? s.otpCode : null,
    deliveryLockedUntil: live ? activeLock(s) : null,
    lastCheckIn: last ? { city: last.city, note: last.note, createdAt: last.createdAt } : null,
    trip: {
      id: trip.id,
      status: trip.status,
      departureDate: trip.departureDate,
      stops: trip.stops,
      truckType: trip.truckType,
      truckRegNo: trip.truckRegNo,
    },
    pickupStop: stop(pickupStopId),
    dropStop: stop(dropStopId),
    shipper: shipper
      ? {
          id: shipper.id,
          fullName: shipper.fullName,
          businessName: shipper.businessName,
          ...trustOf(shipper),
          phone: revealed ? shipper.phone : null,
        }
      : {
          id: null,
          fullName: party?.name ?? 'Customer',
          businessName: null,
          ...NO_TRUST,
          phone: isCarrier ? (party?.phone ?? null) : null,
        },
    carrier: {
      id: carrier.id,
      fullName: carrier.fullName,
      businessName: carrier.businessName,
      ...trustOf(carrier),
      phone: revealed ? carrier.phone : null,
    },
    myReview: mine ? { rating: mine.rating, comment: mine.comment } : null,
    canReview: s.status === 'DELIVERED' && s.shipperId !== null && !mine,
  }
}

/** New shipment priced on the trip's segment; `extra` sets who it is for. */
function makeShipment(
  t: DbTrip,
  pickupStopId: string,
  dropStopId: string,
  b: Record<string, unknown>,
  extra: Pick<DbShipment, 'shipperId' | 'party'>,
): DbShipment {
  const a = t.stops.find((x) => x.id === pickupStopId)!
  const z = t.stops.find((x) => x.id === dropStopId)!
  const weight = Number(b.weightKg)
  const q = quoteFor(t, a.seq, z.seq, weight)
  const commission = Math.round((q.freightPaisa * 500) / 10000)
  return {
    id: uid(),
    referenceCode: 'WL-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
    status: 'REQUESTED',
    tripId: t.id,
    ...extra,
    pickupStopId,
    dropStopId,
    weightKg: weight,
    goodsCategory: b.goodsCategory as Shipment['goodsCategory'],
    goodsDescription: String(b.goodsDescription),
    pickupAddress: String(b.pickupAddress),
    dropAddress: String(b.dropAddress),
    receiverName: String(b.receiverName),
    receiverPhone: String(b.receiverPhone),
    notes: (b.notes as string) ?? null,
    pricing: {
      distanceKm: q.distanceKm,
      ratePerKgPaisa: q.ratePerKgPaisa,
      freightPaisa: q.freightPaisa,
      commissionPaisa: commission,
      carrierPayoutPaisa: q.freightPaisa - commission,
      fullTruckEstimatePaisa: q.fullTruckEstimatePaisa,
      savingPaisa: q.savingPaisa,
      commissionBps: 500,
    },
    freightPaidAt: null,
    otpCode: null,
    trackingToken: null,
    hasDeliveryProof: false,
    statusReason: null,
    createdAt: now(),
    acceptedAt: null,
    pickedUpAt: null,
    inTransitAt: null,
    deliveredAt: null,
    closedAt: null,
    otpAttempts: 0,
    lockedUntil: null,
    events: [{ status: 'REQUESTED', at: now() }],
  }
}

function transition(s: DbShipment, to: ShipmentStatus, reason?: string) {
  s.status = to
  s.events.push({ status: to, at: now() })
  const at = now()
  if (to === 'ACCEPTED') s.acceptedAt = at
  if (to === 'PICKED_UP') s.pickedUpAt = at
  if (to === 'IN_TRANSIT') s.inTransitAt = at
  if (to === 'DELIVERED') s.deliveredAt = at
  if (['REJECTED', 'CANCELLED', 'EXPIRED'].includes(to)) {
    s.closedAt = at
    s.statusReason = reason ?? null
  }
}

const delay = () => new Promise((r) => setTimeout(r, 250))

function inbox() {
  const mine = db.notifications.filter((n) => n.userId === me()?.id)
  return {
    unreadCount: mine.filter((n) => !n.read).length,
    items: mine.slice(0, 30).map(({ userId: _u, ...n }) => n),
  }
}

export const handlers = [
  rest.get(`${API}/health`, () => HttpResponse.json({ status: 'ok', db: 'up' })),
  rest.get(`${API}/cities`, () =>
    HttpResponse.json([...CITIES].sort((a, b) => a.name.localeCompare(b.name))),
  ),

  rest.post(`${API}/auth/login`, async ({ request }) => {
    await delay()
    const body = (await request.json()) as { phone: string; password: string }
    const user = db.users.find((u) => u.phone === body.phone && u.password === body.password)
    if (!user)
      return err(401, 'INVALID_CREDENTIALS', 'That mobile number and password do not match.')
    setSession(user)
    return HttpResponse.json({ user: publicUser(user) })
  }),
  rest.post(`${API}/auth/register`, async ({ request }) => {
    await delay()
    const body = (await request.json()) as {
      fullName: string
      phone: string
      password: string
      role: Role
      businessName?: string
    }
    if (db.users.some((u) => u.phone === body.phone))
      return err(409, 'ALREADY_EXISTS', 'An account with this mobile number already exists.', {
        fields: { phone: ['An account with this mobile number already exists. Log in instead.'] },
      })
    const user: DbUser = {
      id: uid(),
      role: body.role,
      fullName: body.fullName,
      phone: body.phone,
      businessName: body.businessName ?? null,
      createdAt: now(),
      email: null,
      homeCityId: null,
      verified: false,
      password: body.password,
    }
    db.users.push(user)
    setSession(user)
    return HttpResponse.json({ user: publicUser(user) }, { status: 201 })
  }),
  rest.post(`${API}/auth/logout`, () => {
    setSession(null)
    return new HttpResponse(null, { status: 204 })
  }),
  rest.get(`${API}/auth/me`, () => {
    const u = me()
    return u
      ? HttpResponse.json({ user: publicUser(u) })
      : err(401, 'UNAUTHENTICATED', 'Log in to continue.')
  }),

  rest.post(`${API}/auth/forgot-password`, () => new HttpResponse(null, { status: 204 })),
  rest.post(`${API}/auth/reset-password`, () =>
    err(400, 'VALIDATION_FAILED', 'This link has expired or was already used. Ask for a new one.', {
      fields: { token: ['is invalid or expired'] },
    }),
  ),
  rest.patch(`${API}/users/me`, async ({ request }) => {
    const u = me()
    if (!u) return err(401, 'UNAUTHENTICATED', 'Log in to continue.')
    Object.assign(u, await request.json())
    return HttpResponse.json({ user: publicUser(u) })
  }),
  rest.patch(`${API}/users/me/password`, async ({ request }) => {
    const u = me()
    const b = (await request.json()) as { currentPassword: string; newPassword: string }
    if (!u || u.password !== b.currentPassword)
      return err(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.')
    u.password = b.newPassword
    return new HttpResponse(null, { status: 204 })
  }),
  rest.get(`${API}/users/:id/profile`, ({ params }) => {
    const u = db.users.find((x) => x.id === params.id)
    if (!u) return err(404, 'NOT_FOUND', 'User not found.')
    return HttpResponse.json({
      id: u.id,
      fullName: u.fullName,
      role: u.role,
      businessName: u.businessName,
      completedCount: 0,
      memberSince: u.createdAt,
      homeCity: u.homeCityId ? city(u.homeCityId).name : null,
      ...trustOf(u),
      reviews: db.reviews
        .filter((x) => x.subjectId === u.id)
        .map((x) => ({
          id: x.id,
          rating: x.rating,
          comment: x.comment,
          createdAt: x.createdAt,
          author: nameOf(db.users.find((a) => a.id === x.authorId)!),
        })),
    })
  }),
  // Papers are not stored in mock mode, so a carrier simply stays unverified.
  rest.get(`${API}/verification`, () => HttpResponse.json({ verifiedAt: null, latest: null })),

  rest.get(`${API}/route-alerts`, () =>
    HttpResponse.json(
      db.routeAlerts.filter((a) => a.userId === me()?.id).map(({ userId: _u, ...a }) => a),
    ),
  ),
  rest.get(`${API}/route-alerts/demand`, () =>
    HttpResponse.json(
      db.routeAlerts.map((a) => ({
        origin: a.origin,
        destination: a.destination,
        shippers: 1,
        weightKg: a.weightKg,
        dateFrom: a.dateFrom,
        dateTo: a.dateTo,
      })),
    ),
  ),
  rest.post(`${API}/route-alerts`, async ({ request }) => {
    const b = (await request.json()) as {
      originCityId: number
      destinationCityId: number
      weightKg: number
      dateFrom: string
      dateTo: string
    }
    const name = (id: number) => ({ id, name: city(id).name })
    const alert: RouteAlert = {
      id: uid(),
      origin: name(b.originCityId),
      destination: name(b.destinationCityId),
      weightKg: b.weightKg,
      dateFrom: b.dateFrom,
      dateTo: b.dateTo,
      matchCount: 0,
      lastMatchedAt: null,
      createdAt: now(),
    }
    db.routeAlerts.push({ ...alert, userId: me()!.id })
    return HttpResponse.json(alert, { status: 201 })
  }),
  rest.delete(`${API}/route-alerts/:id`, ({ params }) => {
    db.routeAlerts = db.routeAlerts.filter((a) => a.id !== params.id)
    return new HttpResponse(null, { status: 204 })
  }),

  rest.get(`${API}/support/tickets`, () =>
    HttpResponse.json(
      db.tickets.filter((t) => t.userId === me()?.id).map(({ userId: _u, ...t }) => t),
    ),
  ),
  rest.post(`${API}/support/tickets`, async ({ request }) => {
    const b = (await request.json()) as {
      category: SupportTicket['category']
      message: string
      shipmentId?: string
    }
    const s = db.shipments.find((x) => x.id === b.shipmentId)
    const ticket: SupportTicket = {
      id: uid(),
      category: b.category,
      message: b.message,
      status: 'OPEN',
      reply: null,
      answeredAt: null,
      createdAt: now(),
      shipment: s ? { id: s.id, referenceCode: s.referenceCode } : null,
    }
    db.tickets.unshift({ ...ticket, userId: me()!.id })
    return HttpResponse.json(ticket, { status: 201 })
  }),

  rest.get(`${API}/pricing/suggest-rate`, ({ request }) => {
    const q = new URL(request.url).searchParams
    const type = q.get('truckType') as TruckType
    const ids = (q.get('stopCityIds') ?? '').split(',').map(Number)
    const km = distance(ids.map(city))
    const suggested = Math.round((((km * PER_KM[type] * 100) / PAYLOAD[type]) * 0.6) / 50) * 50
    return HttpResponse.json({
      distanceKm: km,
      suggestedRatePerKgPaisa: suggested,
      minPaisa: Math.round(suggested * 0.8),
      maxPaisa: Math.round(suggested * 1.2),
    })
  }),
  rest.get(`${API}/pricing/quote`, ({ request }) => {
    const q = new URL(request.url).searchParams
    const trip = db.trips.find((t) => t.id === q.get('tripId'))
    if (!trip) return err(404, 'NOT_FOUND', 'Trip not found.')
    const a = trip.stops.find((s) => s.city.id === Number(q.get('pickupCityId')))
    const b = trip.stops.find((s) => s.city.id === Number(q.get('dropCityId')))
    if (!a || !b || a.seq >= b.seq)
      return err(400, 'VALIDATION_FAILED', 'Pickup must come before drop-off on this route.')
    return HttpResponse.json(quoteFor(trip, a.seq, b.seq, Number(q.get('weightKg'))))
  }),

  rest.post(`${API}/trips`, async ({ request }) => {
    await delay()
    const u = me()
    if (!u) return err(401, 'UNAUTHENTICATED', 'Log in to continue.')
    const b = (await request.json()) as {
      truckType: TruckType
      truckRegNo: string
      capacityKg: number
      stopCityIds: number[]
      departureDate: string
      ratePerKgPaisa: number
      driverName?: string
      driverPhone?: string
      notes?: string
    }
    const trip: DbTrip = {
      id: uid(),
      status: 'OPEN',
      departureDate: b.departureDate,
      stops: b.stopCityIds.map((c, i) => ({ id: uid(), seq: i, city: city(c) })),
      truckType: b.truckType,
      truckRegNo: b.truckRegNo.toUpperCase(),
      capacityKg: b.capacityKg,
      bookedKg: 0,
      ratePerKgPaisa: b.ratePerKgPaisa,
      driverName: b.driverName ?? null,
      driverPhone: b.driverPhone ?? null,
      notes: b.notes ?? null,
      carrierId: u.id,
      createdAt: now(),
    }
    db.trips.push(trip)
    return HttpResponse.json(toTrip(trip, u), { status: 201 })
  }),
  rest.get(`${API}/trips/mine`, ({ request }) => {
    const u = me()
    const status = new URL(request.url).searchParams.get('status')
    const allowed = status ? status.split(',') : null
    return HttpResponse.json(
      db.trips
        .filter((t) => t.carrierId === u?.id && (!allowed || allowed.includes(t.status)))
        .sort((a, b) => b.departureDate.localeCompare(a.departureDate))
        .map((t) => toTrip(t, u)),
    )
  }),
  rest.get(`${API}/trips/:id`, ({ params }) => {
    const t = db.trips.find((x) => x.id === params.id)
    return t
      ? HttpResponse.json(toTrip(t, me()))
      : err(404, 'NOT_FOUND', 'This trip does not exist.')
  }),
  rest.patch(`${API}/trips/:id`, async ({ params, request }) => {
    const t = db.trips.find((x) => x.id === params.id)
    if (!t) return err(404, 'NOT_FOUND', 'This trip does not exist.')
    if (t.status !== 'OPEN') return err(409, 'INVALID_STATE', 'Only an open trip can be edited.')
    const { stopCityIds, ...rest } = (await request.json()) as Partial<DbTrip> & {
      stopCityIds?: number[]
    }
    if (rest.capacityKg !== undefined && rest.capacityKg < t.bookedKg)
      return err(
        409,
        'CAPACITY_BELOW_BOOKED',
        `Capacity cannot be below the ${t.bookedKg} kg already booked.`,
      )
    Object.assign(t, rest)
    if (stopCityIds) t.stops = stopCityIds.map((c, i) => ({ id: uid(), seq: i, city: city(c) }))
    return HttpResponse.json(toTrip(t, me()))
  }),
  rest.post(`${API}/trips/:id/:action`, async ({ params, request }) => {
    await delay()
    const t = db.trips.find((x) => x.id === params.id)
    if (!t) return err(404, 'NOT_FOUND', 'This trip does not exist.')
    const ships = db.shipments.filter((s) => s.tripId === t.id)
    if (params.action === 'bookings') {
      if (t.carrierId !== me()?.id) return err(403, 'FORBIDDEN', 'This is not your trip.')
      if (t.status !== 'OPEN')
        return err(409, 'INVALID_STATE', 'Space can only be booked while the trip is open.')
      const b = (await request.json()) as Record<string, unknown>
      const a = t.stops.find((x) => x.city.id === Number(b.pickupCityId))
      const z = t.stops.find((x) => x.city.id === Number(b.dropCityId))
      if (!a || !z || a.seq >= z.seq)
        return err(
          400,
          'VALIDATION_FAILED',
          'This truck does not pass through these cities in that order.',
          {
            fields: { dropCityId: ['must come after pickupCityId on the trip route'] },
          },
        )
      const free = t.capacityKg - t.bookedKg
      if (Number(b.weightKg) > free)
        return err(409, 'CAPACITY_EXCEEDED', `Not enough free space: ${free} kg available.`, {
          availableKg: free,
        })
      const s = makeShipment(t, a.id, z.id, b, {
        shipperId: null,
        party: { name: String(b.partyName), phone: String(b.partyPhone) },
      })
      t.bookedKg += s.weightKg
      s.otpCode = String(Math.floor(100000 + Math.random() * 900000))
      s.trackingToken = uid().replace(/-/g, '')
      s.events = []
      db.shipments.push(s)
      transition(s, 'ACCEPTED')
      return HttpResponse.json(toShipment(s, me()), { status: 201 })
    }
    if (params.action === 'check-ins') {
      if (t.status !== 'IN_PROGRESS')
        return err(409, 'INVALID_STATE', 'Start the trip before checking in.')
      const b = (await request.json()) as { cityId: number; note?: string }
      const ci: CheckIn = {
        id: uid(),
        city: city(b.cityId),
        note: b.note ?? null,
        createdAt: now(),
      }
      db.checkIns.set(t.id, [ci, ...(db.checkIns.get(t.id) ?? [])])
      ships.filter((s) => s.status === 'PICKED_UP').forEach((s) => transition(s, 'IN_TRANSIT'))
      return HttpResponse.json(ci, { status: 201 })
    }
    if (params.action === 'start') {
      if (t.status !== 'OPEN') return err(409, 'INVALID_STATE', 'Only an open trip can be started.')
      t.status = 'IN_PROGRESS'
      ships
        .filter((s) => s.status === 'REQUESTED')
        .forEach((s) => transition(s, 'EXPIRED', 'The truck has departed.'))
    } else if (params.action === 'complete') {
      if (ships.some((s) => ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(s.status)))
        return err(
          409,
          'INVALID_STATE',
          'Deliver every booked shipment before completing the trip.',
        )
      t.status = 'COMPLETED'
    } else if (params.action === 'cancel') {
      if (ships.some((s) => ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s.status)))
        return err(
          409,
          'INVALID_STATE',
          'A shipment is already on board, so this trip cannot be cancelled.',
        )
      const b = (await request.json()) as { reason: string }
      t.status = 'CANCELLED'
      ships.forEach((s) => {
        if (s.status === 'REQUESTED') transition(s, 'EXPIRED', b.reason)
        if (s.status === 'ACCEPTED') transition(s, 'CANCELLED', b.reason)
      })
      t.bookedKg = 0
    }
    return HttpResponse.json(toTrip(t, me()))
  }),
  rest.get(`${API}/trips/:id/shipments`, ({ params, request }) => {
    const status = new URL(request.url).searchParams.get('status')
    const allowed = status ? status.split(',') : null
    return HttpResponse.json(
      db.shipments
        .filter((s) => s.tripId === params.id && (!allowed || allowed.includes(s.status)))
        .map((s) => toShipment(s, me())),
    )
  }),
  rest.get(`${API}/trips/:id/check-ins`, ({ params }) =>
    HttpResponse.json(db.checkIns.get(String(params.id)) ?? []),
  ),

  rest.get(`${API}/search/trips`, async ({ request }) => {
    await delay()
    const q = new URL(request.url).searchParams
    const o = Number(q.get('originCityId')),
      d = Number(q.get('destinationCityId')),
      w = Number(q.get('weightKg'))
    const date = q.get('date') ?? dateIn(0),
      flex = Number(q.get('flexDays') ?? 2)
    const lo = new Date(Date.parse(date) - flex * 86400000).toISOString().slice(0, 10)
    const hi = new Date(Date.parse(date) + flex * 86400000).toISOString().slice(0, 10)
    const results = db.trips.flatMap((t) => {
      const a = t.stops.find((s) => s.city.id === o)
      const b = t.stops.find((s) => s.city.id === d)
      if (!a || !b || a.seq >= b.seq || t.status !== 'OPEN' || t.capacityKg - t.bookedKg < w)
        return []
      if (t.departureDate < lo || t.departureDate > hi) return []
      return [
        {
          trip: toTrip(t, me()),
          pickupStopId: a.id,
          dropStopId: b.id,
          quote: quoteFor(t, a.seq, b.seq, w),
        },
      ]
    })
    results.sort((x, y) =>
      q.get('sort') === 'date'
        ? x.trip.departureDate.localeCompare(y.trip.departureDate)
        : x.quote.freightPaisa - y.quote.freightPaisa,
    )
    return HttpResponse.json(results)
  }),

  rest.post(`${API}/shipments`, async ({ request }) => {
    await delay()
    const u = me()
    if (!u) return err(401, 'UNAUTHENTICATED', 'Log in to continue.')
    const b = (await request.json()) as Record<string, string | number>
    const t = db.trips.find((x) => x.id === b.tripId)
    if (!t) return err(404, 'NOT_FOUND', 'This trip does not exist.')
    if (t.status !== 'OPEN')
      return err(409, 'INVALID_STATE', 'This truck is no longer taking bookings.')
    const a = t.stops.find((s) => s.city.id === Number(b.pickupCityId))!
    const z = t.stops.find((s) => s.city.id === Number(b.dropCityId))!
    const weight = Number(b.weightKg)
    if (weight > t.capacityKg - t.bookedKg)
      return err(
        409,
        'CAPACITY_EXCEEDED',
        `This truck has ${t.capacityKg - t.bookedKg} kg free, less than your ${weight} kg.`,
        { availableKg: t.capacityKg - t.bookedKg },
      )
    if (
      db.shipments.some(
        (s) =>
          s.tripId === t.id && s.shipperId === u.id && ['REQUESTED', 'ACCEPTED'].includes(s.status),
      )
    )
      return err(409, 'ALREADY_EXISTS', 'You already have an active request on this truck.')
    const s = makeShipment(t, a.id, z.id, b, { shipperId: u.id, party: null })
    db.shipments.push(s)
    return HttpResponse.json(toShipment(s, u), { status: 201 })
  }),
  rest.get(`${API}/shipments/mine`, () => {
    const u = me()
    return HttpResponse.json(
      db.shipments
        .filter((s) => s.shipperId === u?.id)
        .reverse()
        .map((s) => toShipment(s, u)),
    )
  }),
  rest.get(`${API}/shipments/:id`, ({ params }) => {
    const s = db.shipments.find((x) => x.id === params.id)
    return s
      ? HttpResponse.json(toShipment(s, me()))
      : err(404, 'NOT_FOUND', 'This shipment does not exist.')
  }),
  rest.post(`${API}/shipments/:id/otp/regenerate`, async ({ params }) => {
    await delay()
    const s = db.shipments.find((x) => x.id === params.id)
    if (!s) return err(404, 'NOT_FOUND', 'This shipment does not exist.')
    if (s.shipperId !== me()?.id) return err(403, 'FORBIDDEN', 'This is not your shipment.')
    if (!['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(s.status))
      return err(
        409,
        'INVALID_STATE',
        'A new code can only be issued while the shipment is accepted or on the way.',
      )
    s.otpCode = String(Math.floor(100000 + Math.random() * 900000))
    s.otpAttempts = 0
    s.lockedUntil = null
    return HttpResponse.json({ otpCode: s.otpCode })
  }),
  // Platform dues: commission on the carrier's delivered loads (payments are not stored in mock mode).
  rest.get(`${API}/payments/summary`, () => {
    const u = me()
    const owed = db.shipments
      .filter(
        (s) =>
          s.status === 'DELIVERED' && db.trips.find((t) => t.id === s.tripId)?.carrierId === u?.id,
      )
      .reduce((sum, s) => sum + s.pricing.commissionPaisa, 0)
    return HttpResponse.json({
      owedPaisa: owed,
      paidPaisa: 0,
      pendingPaisa: 0,
      balancePaisa: owed,
      deliveredShipments: 0,
      commissionBps: 500,
      payTo: {
        accountTitle: 'WapsiLoad (demo)',
        easypaisa: '0345 0000000',
        jazzcash: '0300 0000000',
      },
      payments: [],
    })
  }),
  rest.get(`${API}/notifications`, () => HttpResponse.json(inbox())),
  rest.post(`${API}/notifications/read-all`, () => {
    db.notifications.forEach((n) => n.userId === me()?.id && (n.read = true))
    return HttpResponse.json(inbox())
  }),
  rest.post(`${API}/notifications/:id/read`, ({ params }) => {
    const n = db.notifications.find((x) => x.id === params.id && x.userId === me()?.id)
    if (!n) return err(404, 'NOT_FOUND', 'Notification not found.')
    n.read = true
    return HttpResponse.json(inbox())
  }),
  rest.post(`${API}/shipments/:id/deliver`, async ({ params, request }) => {
    await delay()
    const s = db.shipments.find((x) => x.id === params.id)
    if (!s) return err(404, 'NOT_FOUND', 'This shipment does not exist.')
    if (!['PICKED_UP', 'IN_TRANSIT'].includes(s.status))
      return err(409, 'INVALID_STATE', 'Only a picked-up shipment can be delivered.')
    const locked = activeLock(s)
    if (locked) return lockedErr(locked)
    const form = await request.formData()
    if (form.get('otp') !== s.otpCode) {
      if (s.lockedUntil) {
        s.lockedUntil = null // an expired lock starts a fresh count
        s.otpAttempts = 0
      }
      s.otpAttempts++
      if (s.otpAttempts >= 5) {
        s.lockedUntil = new Date(Date.now() + LOCK_MS).toISOString()
        if (s.shipperId)
          db.notifications.unshift({
            id: uid(),
            userId: s.shipperId,
            kind: 'OTP_LOCKED',
            title: `5 wrong delivery codes on ${s.referenceCode}`,
            body: 'The driver entered a wrong delivery code 5 times. Delivery is locked for 30 minutes. Check that your receiver has the right code, or issue a new one.',
            shipmentId: s.id,
            link: `/app/shipments/${s.id}`,
            read: false,
            createdAt: now(),
          })
        return lockedErr(s.lockedUntil)
      }
      return err(
        422,
        'OTP_INCORRECT',
        `That delivery code is wrong. ${5 - s.otpAttempts} attempts left.`,
        { attemptsLeft: 5 - s.otpAttempts },
      )
    }
    s.hasDeliveryProof = true
    transition(s, 'DELIVERED')
    const t = db.trips.find((x) => x.id === s.tripId)!
    if (
      t.status === 'IN_PROGRESS' &&
      !db.shipments.some(
        (x) => x.tripId === t.id && ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(x.status),
      )
    )
      t.status = 'COMPLETED'
    return HttpResponse.json(toShipment(s, me()))
  }),
  rest.post(`${API}/shipments/:id/:action`, async ({ params, request }) => {
    await delay()
    const s = db.shipments.find((x) => x.id === params.id)
    if (!s) return err(404, 'NOT_FOUND', 'This shipment does not exist.')
    const t = db.trips.find((x) => x.id === s.tripId)!
    const body = request.headers.get('content-type')?.includes('json')
      ? ((await request.json()) as {
          reason?: string
          received?: boolean
          rating?: number
          comment?: string
        })
      : {}
    const bad = () =>
      err(
        409,
        'INVALID_STATE',
        `This shipment is ${s.status.toLowerCase().replace('_', ' ')}, so that action is not available.`,
      )
    switch (params.action) {
      case 'accept': {
        if (s.status !== 'REQUESTED') return bad()
        if (t.bookedKg + s.weightKg > t.capacityKg)
          return err(
            409,
            'CAPACITY_EXCEEDED',
            `Only ${t.capacityKg - t.bookedKg} kg is free on this truck.`,
            { availableKg: t.capacityKg - t.bookedKg },
          )
        t.bookedKg += s.weightKg
        s.otpCode = String(Math.floor(100000 + Math.random() * 900000))
        s.trackingToken = uid().replace(/-/g, '')
        transition(s, 'ACCEPTED')
        break
      }
      case 'reject':
        if (s.status !== 'REQUESTED') return bad()
        transition(s, 'REJECTED', body.reason)
        break
      case 'cancel':
        if (!['REQUESTED', 'ACCEPTED'].includes(s.status)) return bad()
        if (t.carrierId === me()?.id && !body.reason)
          return err(400, 'VALIDATION_FAILED', 'Tell the shipper why.', {
            fields: { reason: ['is required'] },
          })
        if (s.status === 'ACCEPTED') t.bookedKg -= s.weightKg
        transition(s, 'CANCELLED', body.reason)
        break
      case 'pickup':
        if (s.status !== 'ACCEPTED') return bad()
        transition(s, 'PICKED_UP')
        break
      case 'in-transit':
        if (s.status !== 'PICKED_UP') return bad()
        transition(s, 'IN_TRANSIT')
        break
      case 'freight-received':
        if (!['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s.status)) return bad()
        s.freightPaidAt = body.received ? now() : null
        break
      case 'review': {
        const author = me()!
        if (s.status !== 'DELIVERED' || !s.shipperId) return bad()
        if (db.reviews.some((x) => x.shipmentId === s.id && x.authorId === author.id))
          return err(409, 'ALREADY_EXISTS', 'You already reviewed this delivery.')
        const review = { rating: body.rating!, comment: body.comment ?? null }
        db.reviews.push({
          id: uid(),
          shipmentId: s.id,
          authorId: author.id,
          subjectId: author.id === s.shipperId ? t.carrierId : s.shipperId,
          createdAt: now(),
          ...review,
        })
        return HttpResponse.json(review, { status: 201 })
      }
      default:
        return err(404, 'NOT_FOUND', 'Unknown action.')
    }
    return HttpResponse.json(toShipment(s, me()))
  }),

  rest.get(`${API}/tracking/:token`, ({ params }) => {
    const s = db.shipments.find((x) => x.trackingToken === params.token)
    if (!s) return err(404, 'NOT_FOUND', 'No shipment matches this tracking link.')
    const t = db.trips.find((x) => x.id === s.tripId)!
    const carrier = db.users.find((u) => u.id === t.carrierId)!
    const pickup = t.stops.find((x) => x.id === s.pickupStopId)!
    const drop = t.stops.find((x) => x.id === s.dropStopId)!
    const checks = s.pickedUpAt
      ? (db.checkIns.get(t.id) ?? []).filter((c) => c.createdAt >= s.pickedUpAt!)
      : []
    return HttpResponse.json({
      referenceCode: s.referenceCode,
      status: s.status,
      route: t.stops.map((x) => ({
        city: x.city,
        seq: x.seq,
        isPickup: x.id === pickup.id,
        isDrop: x.id === drop.id,
      })),
      timeline: s.events,
      checkIns: checks.map((c) => ({ city: c.city, note: c.note, at: c.createdAt })),
      carrierFirstName: carrier.fullName.split(' ')[0],
      truckType: t.truckType,
      departureDate: t.departureDate,
      deliveredAt: s.deliveredAt,
      hasProof: s.hasDeliveryProof,
    })
  }),
  rest.get(`${API}/tracking/:token/proof`, () =>
    err(404, 'NOT_FOUND', 'Photo not available in mock mode.'),
  ),
  rest.get(`${API}/shipments/:id/proof`, () =>
    err(404, 'NOT_FOUND', 'Photo not available in mock mode.'),
  ),

  rest.get(`${API}/dashboard/carrier`, () => {
    const u = me()
    const trips = db.trips.filter((t) => t.carrierId === u?.id)
    const ids = new Set(trips.map((t) => t.id))
    const ships = db.shipments.filter((s) => ids.has(s.tripId))
    const delivered = ships.filter((s) => s.status === 'DELIVERED')
    const total = delivered.reduce((a, s) => a + s.pricing.carrierPayoutPaisa, 0)
    const completed = trips.filter((t) => t.status === 'COMPLETED')
    const lf = completed.length
      ? completed.reduce(
          (a, t) =>
            a +
            delivered.filter((s) => s.tripId === t.id).reduce((x, s) => x + s.weightKg, 0) /
              t.capacityKg,
          0,
        ) / completed.length
      : 0
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date()
      d.setMonth(d.getMonth() - (5 - i))
      return d.toISOString().slice(0, 7)
    })
    return HttpResponse.json({
      totalEarningsPaisa: total,
      monthEarningsPaisa: total,
      completedTrips: completed.length,
      avgLoadFactor: lf,
      pendingRequests: ships.filter((s) => s.status === 'REQUESTED').length,
      activeTrips: trips.filter((t) => t.status === 'IN_PROGRESS').length,
      upcomingTrips: trips.filter((t) => t.status === 'OPEN').map((t) => toTrip(t, u ?? null)),
      earningsByMonth: months.map((m, i) => ({ month: m, payoutPaisa: i === 5 ? total : 0 })),
    })
  }),
  rest.get(`${API}/dashboard/shipper`, () => {
    const u = me()
    const mine = db.shipments.filter((s) => s.shipperId === u?.id)
    const delivered = mine.filter((s) => s.status === 'DELIVERED')
    return HttpResponse.json({
      totalShipments: mine.length,
      activeShipments: mine.filter((s) =>
        ['REQUESTED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(s.status),
      ).length,
      deliveredShipments: delivered.length,
      totalSpentPaisa: delivered.reduce((a, s) => a + s.pricing.freightPaisa, 0),
      totalSavedPaisa: delivered.reduce((a, s) => a + s.pricing.savingPaisa, 0),
      recentShipments: mine
        .slice(-5)
        .reverse()
        .map((s) => toShipment(s, u)),
    })
  }),
]

/** Reset between tests. */
export function resetMockDb() {
  db.users.length = 0
  db.trips.length = 0
  db.shipments.length = 0
  db.checkIns.clear()
  db.notifications.length = 0
  db.reviews.length = 0
  db.routeAlerts = []
  db.tickets.length = 0
  setSession(null)
  seed()
}

/** Test shortcut: jsdom's FormData cannot be sent through Node's fetch, so the photo step is skipped. */
export function deliverForTest(shipmentId: string) {
  const s = db.shipments.find((x) => x.id === shipmentId)!
  transition(s, 'PICKED_UP')
  transition(s, 'DELIVERED')
}
