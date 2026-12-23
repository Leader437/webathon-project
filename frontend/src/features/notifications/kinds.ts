import {
  BadgeCheck,
  Banknote,
  CalendarClock,
  CircleCheck,
  CircleX,
  Inbox,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Route,
  ShieldAlert,
  Star,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import type { AppNotification, NotificationKind } from '@/types/api'

type Tone = 'bad' | 'good' | 'act' | 'info'

export const TONE_CLASS: Record<Tone, string> = {
  bad: 'bg-chili-50 text-chili',
  good: 'bg-success-50 text-success',
  act: 'bg-marigold-50 text-marigold-ink',
  info: 'bg-cobalt-50 text-cobalt',
}

/** `pin`: also shown on the home page until opened, because waiting costs the reader something. */
export const KIND: Record<NotificationKind, { icon: LucideIcon; tone: Tone; pin?: true }> = {
  OTP_LOCKED: { icon: ShieldAlert, tone: 'bad', pin: true },
  PAYMENT_VERIFIED: { icon: CircleCheck, tone: 'good' },
  PAYMENT_REJECTED: { icon: CircleX, tone: 'bad', pin: true },
  BOOKING_REQUESTED: { icon: Inbox, tone: 'act' },
  BOOKING_ACCEPTED: { icon: CircleCheck, tone: 'good' },
  BOOKING_REJECTED: { icon: CircleX, tone: 'bad' },
  BOOKING_CANCELLED: { icon: CircleX, tone: 'bad', pin: true },
  BOOKING_EXPIRED: { icon: CalendarClock, tone: 'info' },
  SHIPMENT_PICKED_UP: { icon: PackageCheck, tone: 'info' },
  SHIPMENT_IN_TRANSIT: { icon: Truck, tone: 'info' },
  SHIPMENT_CHECK_IN: { icon: MapPin, tone: 'info' },
  SHIPMENT_DELIVERED: { icon: PackageCheck, tone: 'good' },
  FREIGHT_RECEIVED: { icon: Banknote, tone: 'good' },
  TRIP_CLOSED: { icon: CalendarClock, tone: 'info' },
  TRIP_OVERDUE: { icon: CalendarClock, tone: 'act', pin: true },
  ROUTE_MATCH: { icon: Route, tone: 'act', pin: true },
  REVIEW_RECEIVED: { icon: Star, tone: 'good' },
  VERIFICATION_APPROVED: { icon: BadgeCheck, tone: 'good' },
  VERIFICATION_REJECTED: { icon: CircleX, tone: 'bad', pin: true },
  TICKET_ANSWERED: { icon: MessageSquareText, tone: 'info', pin: true },
}

/** An API newer than this page may send a kind it does not know. */
export const kindOf = (kind: NotificationKind) =>
  KIND[kind] ?? { icon: MessageSquareText, tone: 'info' as const }

/** Where an alert leads. Alerts from before links existed carry only a shipment. */
export function linkFor(n: AppNotification): string | null {
  if (n.link?.startsWith('/app')) return n.link
  if (n.kind === 'PAYMENT_VERIFIED' || n.kind === 'PAYMENT_REJECTED') return '/app/payments'
  return n.shipmentId ? `/app/shipments/${n.shipmentId}` : null
}
