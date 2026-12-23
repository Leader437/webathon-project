// Mirrors docs/API_CONTRACT.md §5 (admin panel). Change the contract first, then this file.
import type {
  GoodsCategory,
  Role,
  ShipmentStatus,
  SupportTicket,
  TripStatus,
  TruckType,
  VerificationStatus,
} from '@/types/api'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface CityRef {
  id: number
  name: string
}

export interface Party {
  id: string
  fullName: string
  phone: string
  businessName: string | null
  isActive: boolean
}

export type AdminActionType =
  | 'USER_SUSPENDED'
  | 'USER_REACTIVATED'
  | 'TRIP_CANCELLED'
  | 'SHIPMENT_CANCELLED'
  | 'SHIPMENT_OTP_RESET'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'CARRIER_VERIFIED'
  | 'VERIFICATION_REJECTED'
  | 'TICKET_RESOLVED'
  | 'PASSWORD_RESET_ISSUED'

export type AdminTargetType = 'USER' | 'TRIP' | 'SHIPMENT' | 'PAYMENT'

export interface AdminAction {
  id: string
  action: AdminActionType
  targetType: AdminTargetType
  targetId: string
  targetLabel: string | null
  reason: string | null
  createdAt: string
  admin: { id: string; fullName: string } | null
}

export interface AdminUser {
  id: string
  role: Role
  fullName: string
  phone: string
  email: string | null
  businessName: string | null
  homeCity: CityRef | null
  isActive: boolean
  verified: boolean
  createdAt: string
  tripsCount: number
  shipmentsCount: number
}

export interface AdminTrip {
  id: string
  status: TripStatus
  truckType: TruckType
  truckRegNo: string
  departureDate: string
  capacityKg: number
  bookedKg: number
  ratePerKgPaisa: number
  driverName: string | null
  driverPhone: string | null
  cancelReason: string | null
  route: CityRef[]
  carrier: Party
  shipmentsCount: number
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
}

export interface AdminShipment {
  id: string
  referenceCode: string
  status: ShipmentStatus
  weightKg: number
  goodsCategory: GoodsCategory
  freightPaisa: number
  commissionPaisa: number
  carrierPayoutPaisa: number
  otpFailedAttempts: number
  otpLocked: boolean
  /** End of the current 30-minute wrong-code lock, or null. */
  otpLockedUntil: string | null
  pickupCity: CityRef
  dropCity: CityRef
  /** For a direct booking: the carrier's customer, with id null. */
  shipper: Omit<Party, 'id' | 'isActive'> & { id: string | null; isActive?: boolean }
  bookedByCarrier: boolean
  carrier: Party
  tripId: string
  truckRegNo: string
  departureDate: string
  createdAt: string
  deliveredAt: string | null
}

export interface AdminUserDetail extends AdminUser {
  stats: {
    tripsByStatus: Partial<Record<TripStatus, number>>
    shipmentsByStatus: Partial<Record<ShipmentStatus, number>>
    earnedPaisa: number
    spentPaisa: number
  }
  recentTrips: AdminTrip[]
  recentShipments: AdminShipment[]
  actions: AdminAction[]
}

export interface AdminTripDetail extends AdminTrip {
  checkIns: { id: string; city: CityRef; note: string | null; createdAt: string }[]
  shipments: AdminShipment[]
  actions: AdminAction[]
}

export interface AdminShipmentDetail extends AdminShipment {
  goodsDescription: string
  pickupAddress: string
  dropAddress: string
  receiverName: string
  receiverPhone: string
  notes: string | null
  statusReason: string | null
  distanceKm: number
  ratePerKgPaisa: number
  commissionBps: number
  fullTruckEstimatePaisa: number
  trackingToken: string | null
  acceptedAt: string | null
  pickedUpAt: string | null
  inTransitAt: string | null
  closedAt: string | null
  proof: { uploadedAt: string; sizeBytes: number; mimeType: string } | null
  events: {
    fromStatus: ShipmentStatus | null
    toStatus: ShipmentStatus
    note: string | null
    createdAt: string
    actor: { id: string; fullName: string; role: Role } | null
  }[]
  actions: AdminAction[]
}

export type OverviewRange = 7 | 30 | 90

export interface AdminOverview {
  range: { days: OverviewRange; from: string; to: string }
  kpis: {
    gmvPaisa: number
    commissionPaisa: number
    carrierPayoutPaisa: number
    deliveredShipments: number
    deliveredKg: number
    newShipments: number
    newUsers: number
    previous: {
      gmvPaisa: number
      commissionPaisa: number
      deliveredShipments: number
      newShipments: number
      newUsers: number
    }
  }
  totals: {
    users: { total: number; shippers: number; carriers: number; admins: number; suspended: number }
    trips: Record<TripStatus | 'total', number>
    shipments: Record<ShipmentStatus | 'total', number>
    allTimeGmvPaisa: number
    allTimeCommissionPaisa: number
    pipelinePaisa: number
    collectedPaisa: number
    outstandingPaisa: number
  }
  capacity: { liveCapacityKg: number; liveBookedKg: number }
  series: {
    date: string
    newShipments: number
    delivered: number
    gmvPaisa: number
    commissionPaisa: number
    newUsers: number
  }[]
  goodsMix: { category: GoodsCategory; shipments: number; weightKg: number }[]
  truckMix: { truckType: TruckType; trips: number }[]
  topRoutes: { from: string; to: string; shipments: number; weightKg: number; gmvPaisa: number }[]
  topCarriers: {
    id: string
    fullName: string
    businessName: string | null
    delivered: number
    payoutPaisa: number
  }[]
  attention: {
    otpLocked: number
    staleRequests: number
    overdueTrips: number
    pendingPayments: number
    pendingVerifications: number
    openTickets: number
    passwordResets: number
  }
  recentActions: AdminAction[]
}

export type PaymentParty = {
  id: string
  fullName: string
  businessName: string | null
  phone: string
  isActive: boolean
}

export interface AdminPayment {
  id: string
  amountPaisa: number
  method: 'EASYPAISA' | 'JAZZCASH'
  transactionRef: string
  status: 'PENDING' | 'VERIFIED' | 'REJECTED'
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
  carrier: PaymentParty
  reviewedBy: { id: string; fullName: string } | null
}

export interface CarrierDue {
  id: string
  carrier: PaymentParty
  owedPaisa: number
  paidPaisa: number
  pendingPaisa: number
  balancePaisa: number
  deliveredShipments: number
  lastPaymentAt: string | null
}

export type PaymentsPage = Page<AdminPayment> & { pendingCount: number }
export type DuesPage = Page<CarrierDue> & {
  totals: { owedPaisa: number; paidPaisa: number; pendingPaisa: number; outstandingPaisa: number }
}

export interface AdminVerification {
  id: string
  status: VerificationStatus
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
  /** false once rejected: the photos are deleted then. */
  hasPapers: boolean
  carrier: Party
  reviewedBy: { id: string; fullName: string } | null
}

export interface AdminTicket extends SupportTicket {
  user: Party & { role: Role }
  answeredBy: { id: string; fullName: string } | null
}

export interface AdminPasswordReset {
  id: string
  status: 'WAITING' | 'SENT' | 'EXPIRED' | 'USED'
  createdAt: string
  issuedAt: string | null
  expiresAt: string | null
  usedAt: string | null
  issuedBy: { id: string; fullName: string } | null
  user: Party & { role: Role }
}

/** Shown once: the API keeps only a hash of the link. */
export interface IssuedReset {
  phone: string
  link: string
  expiresAt: string
}

export type VerificationsPageData = Page<AdminVerification> & { pendingCount: number }
export type TicketsPageData = Page<AdminTicket> & { openCount: number }
export type PasswordResetsPageData = Page<AdminPasswordReset> & { waitingCount: number }
