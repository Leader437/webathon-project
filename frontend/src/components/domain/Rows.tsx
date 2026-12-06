import { Link } from 'react-router-dom'
import { ChevronRight, MapPin } from 'lucide-react'
import type { Shipment, Trip } from '@/types/api'
import { formatAgo, formatKg, formatMoney, formatRatePerKg, formatTripDate } from '@/lib/format'
import { tripStatusLabel, truckTypeShort } from '@/lib/labels'
import { LoadBar } from './LoadBar'
import { RouteInline } from './RouteLine'
import { ShipmentStatusPill, TripStatusPill } from './StatusPill'

export function TripRow({ trip, to }: { trip: Trip; to: string }) {
  return (
    <li>
      <Link
        to={to}
        aria-label={`${trip.stops.map((st) => st.city.name).join(' to ')}, ${formatTripDate(trip.departureDate)}, ${tripStatusLabel[trip.status]}, ${trip.capacityKg - trip.bookedKg} kg free`}
        className="group flex flex-col gap-3 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4 transition-colors hover:border-ink/30 md:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <RouteInline
            stops={trip.stops.map((s) => ({ key: s.id, city: s.city }))}
            className="text-lg"
          />
          <TripStatusPill status={trip.status} />
        </div>
        <p className="figures text-sm text-muted">
          {formatTripDate(trip.departureDate)} · {truckTypeShort[trip.truckType]} ·{' '}
          {trip.truckRegNo} · {formatRatePerKg(trip.ratePerKgPaisa)}
        </p>
        <LoadBar
          capacityKg={trip.capacityKg}
          bookedKg={trip.bookedKg}
          pendingKg={trip.pendingKg}
          size="md"
        />
      </Link>
    </li>
  )
}

export function ShipmentRow({ shipment, to }: { shipment: Shipment; to: string }) {
  return (
    <li>
      <Link
        to={to}
        className="flex items-center gap-4 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4 transition-colors hover:border-ink/30"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="figures text-sm text-muted">{shipment.referenceCode}</span>
            <ShipmentStatusPill status={shipment.status} />
          </div>
          <p className="font-semibold">
            {shipment.pickupStop.city.name} to {shipment.dropStop.city.name}
          </p>
          <p className="figures text-sm text-muted">
            {formatKg(shipment.weightKg)} · {formatTripDate(shipment.trip.departureDate)} ·{' '}
            {formatMoney(shipment.pricing.freightPaisa)}
          </p>
          {shipment.lastCheckIn && (
            <p className="flex items-center gap-1.5 text-sm text-lacquer">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              Truck checked in at {shipment.lastCheckIn.city.name} ·{' '}
              {formatAgo(shipment.lastCheckIn.createdAt)}
            </p>
          )}
          {shipment.deliveryLockedUntil && (
            <p className="text-sm font-semibold text-chili">
              Delivery locked: 5 wrong codes entered
            </p>
          )}
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  )
}

export function Stat({
  label,
  value,
  hint,
  tone = 'ink',
}: {
  label: string
  value: string
  hint?: string
  tone?: 'ink' | 'lacquer'
}) {
  return (
    <div className="flex flex-col gap-1 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4">
      <span className="text-sm text-muted">{label}</span>
      <span className={`figures text-2xl ${tone === 'lacquer' ? 'text-lacquer' : 'text-ink'}`}>
        {value}
      </span>
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  )
}
