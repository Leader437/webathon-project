import type { ShipmentStatus, TripStatus } from '@/types/api'
import { shipmentStatusLabel, tripStatusLabel } from '@/lib/labels'

const shipmentTone: Record<ShipmentStatus, string> = {
  REQUESTED: 'bg-marigold-50 text-ink border-marigold/50',
  ACCEPTED: 'bg-cobalt-50 text-cobalt border-cobalt/30',
  PICKED_UP: 'bg-cobalt-50 text-cobalt border-cobalt/30',
  IN_TRANSIT: 'bg-cobalt text-white border-cobalt',
  DELIVERED: 'bg-lacquer-50 text-lacquer border-lacquer/30',
  REJECTED: 'bg-chili-50 text-chili border-chili/30',
  CANCELLED: 'bg-chili-50 text-chili border-chili/30',
  EXPIRED: 'bg-limewash text-muted border-dust',
}

const tripTone: Record<TripStatus, string> = {
  OPEN: 'bg-lacquer-50 text-lacquer border-lacquer/30',
  IN_PROGRESS: 'bg-cobalt text-white border-cobalt',
  COMPLETED: 'bg-limewash text-ink border-dust',
  CANCELLED: 'bg-chili-50 text-chili border-chili/30',
}

const pill =
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap'

export function ShipmentStatusPill({ status }: { status: ShipmentStatus }) {
  return <span className={`${pill} ${shipmentTone[status]}`}>{shipmentStatusLabel[status]}</span>
}

export function TripStatusPill({ status }: { status: TripStatus }) {
  return <span className={`${pill} ${tripTone[status]}`}>{tripStatusLabel[status]}</span>
}
