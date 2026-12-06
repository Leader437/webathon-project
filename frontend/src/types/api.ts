// Mirrors docs/API_CONTRACT.md exactly. Change the contract first, then this file.

export type Role = 'SHIPPER' | 'CARRIER' | 'ADMIN'
/** Roles that use the marketplace app at /app (admins use /admin). */
export type AppRole = Exclude<Role, 'ADMIN'>
export type TruckType = 'SHEHZORE' | 'MAZDA' | 'SIX_WHEELER' | 'TEN_WHEELER' | 'TRAILER_22_WHEELER'
export type TripStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type ShipmentStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
export type GoodsCategory =
  | 'GENERAL'
  | 'TEXTILES'
  | 'FOOD_PACKAGED'
  | 'AGRICULTURE'
  | 'ELECTRONICS'
  | 'FURNITURE'
  | 'BUILDING_MATERIALS'
  | 'MACHINERY_PARTS'
  | 'OTHER'

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'INVALID_STATE'
  | 'CAPACITY_EXCEEDED'
  | 'OTP_INCORRECT'
  | 'OTP_LOCKED'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR'

export interface ApiErrorBody {
  statusCode: number
  code: ErrorCode
  message: string
  details?: Record<string, unknown>
}

export interface User {
  id: string
  role: Role
  fullName: string
  phone: string
  businessName: string | null
  createdAt: string
}

export interface City {
  id: number
  name: string
  nameUr: string
  province: string
  latitude: number
  longitude: number
}

export interface TripStop {
  id: string
  seq: number
  city: City
}

export interface CarrierSummary {
  id: string
  fullName: string
  businessName: string | null
  completedTrips: number
}

export interface Trip {
  id: string
  status: TripStatus
  departureDate: string
  stops: TripStop[]
  truckType: TruckType
  truckRegNo: string
  capacityKg: number
  bookedKg: number
  pendingKg: number
  freeKg: number
  ratePerKgPaisa: number
  driverName: string | null
  driverPhone: string | null
  notes: string | null
  carrier: CarrierSummary
  createdAt: string
}

export interface Quote {
  distanceKm: number
  weightKg: number
  ratePerKgPaisa: number
  freightPaisa: number
  fullTruckType: TruckType
  fullTruckEstimatePaisa: number
  savingPaisa: number
}

export interface SearchResult {
  trip: Trip
  pickupStopId: string
  dropStopId: string
  quote: Quote
}

export interface PartySummary {
  /** null for a direct booking's customer, who has no WapsiLoad account. */
  id: string | null
  fullName: string
  businessName: string | null
  phone: string | null
}

export interface Shipment {
  id: string
  referenceCode: string
  status: ShipmentStatus
  trip: {
    id: string
    status: TripStatus
    departureDate: string
    stops: TripStop[]
    truckType: TruckType
    truckRegNo: string
  }
  pickupStop: TripStop
  dropStop: TripStop
  weightKg: number
  goodsCategory: GoodsCategory
  goodsDescription: string
  pickupAddress: string
  dropAddress: string
  receiverName: string
  receiverPhone: string
  notes: string | null
  pricing: {
    distanceKm: number
    ratePerKgPaisa: number
    freightPaisa: number
    commissionPaisa: number
    carrierPayoutPaisa: number
    fullTruckEstimatePaisa: number
    savingPaisa: number
  }
  shipper: PartySummary
  carrier: PartySummary
  /** Booked by the carrier for an off-platform customer (shipper = that customer). */
  bookedByCarrier: boolean
  otpCode: string | null
  /** Set while delivery is locked after 5 wrong codes (30 minutes). */
  deliveryLockedUntil: string | null
  /** The truck's latest check-in while the shipment is booked or on the way. */
  lastCheckIn: { city: City; note: string | null; createdAt: string } | null
  trackingToken: string | null
  hasDeliveryProof: boolean
  statusReason: string | null
  createdAt: string
  acceptedAt: string | null
  pickedUpAt: string | null
  inTransitAt: string | null
  deliveredAt: string | null
  closedAt: string | null
}

export interface CheckIn {
  id: string
  city: City
  note: string | null
  createdAt: string
}

export interface TrackingView {
  referenceCode: string
  status: ShipmentStatus
  route: { city: City; seq: number; isPickup: boolean; isDrop: boolean }[]
  timeline: { status: ShipmentStatus; at: string }[]
  checkIns: { city: City; note: string | null; at: string }[]
  carrierFirstName: string
  truckType: TruckType
  departureDate: string
  deliveredAt: string | null
  hasProof: boolean
}

export interface SuggestedRate {
  distanceKm: number
  suggestedRatePerKgPaisa: number
  minPaisa: number
  maxPaisa: number
}

export interface CarrierDashboard {
  totalEarningsPaisa: number
  monthEarningsPaisa: number
  completedTrips: number
  avgLoadFactor: number
  pendingRequests: number
  activeTrips: number
  upcomingTrips: Trip[]
  earningsByMonth: { month: string; payoutPaisa: number }[]
}

export interface ShipperDashboard {
  totalShipments: number
  activeShipments: number
  deliveredShipments: number
  totalSpentPaisa: number
  totalSavedPaisa: number
  recentShipments: Shipment[]
}

export interface AppNotification {
  id: string
  kind: 'OTP_LOCKED' | 'PAYMENT_VERIFIED' | 'PAYMENT_REJECTED'
  title: string
  body: string
  shipmentId: string | null
  read: boolean
  createdAt: string
}

export interface NotificationInbox {
  unreadCount: number
  items: AppNotification[]
}

export type PaymentMethod = 'EASYPAISA' | 'JAZZCASH'
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'

export interface CarrierPayment {
  id: string
  amountPaisa: number
  method: PaymentMethod
  transactionRef: string
  status: PaymentStatus
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
}

export interface PaymentSummary {
  owedPaisa: number
  paidPaisa: number
  pendingPaisa: number
  balancePaisa: number
  deliveredShipments: number
  commissionBps: number
  payTo: { accountTitle: string | null; easypaisa: string | null; jazzcash: string | null }
  payments: CarrierPayment[]
}
