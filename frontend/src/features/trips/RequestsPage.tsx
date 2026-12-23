import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Inbox } from 'lucide-react'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui/States'
import { ShipmentStatusPill } from '@/components/domain/StatusPill'
import { PersonLine } from '@/components/domain/Trust'
import { CarrierShipmentActions } from '@/features/shipments/CarrierShipmentActions'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import { formatKg, formatMoney, formatTripDate } from '@/lib/format'
import { goodsCategoryLabel } from '@/lib/labels'
import type { Shipment } from '@/types/api'
import { useMyTrips } from './api'

export function RequestsPage() {
  const trips = useMyTrips('OPEN')
  const lists = useQueries({
    queries: (trips.data ?? []).map((t) => ({
      queryKey: qk.tripShipments(t.id, 'REQUESTED'),
      queryFn: () =>
        http.get<Shipment[]>(`/trips/${t.id}/shipments`, { query: { status: 'REQUESTED' } }),
      refetchInterval: 20_000,
    })),
  })
  const loading = trips.isPending || lists.some((l) => l.isPending)
  const requests = lists
    .flatMap((l) => l.data ?? [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <>
      <PageHeader
        title="Booking requests"
        subtitle="Accept the loads you want. Space is reserved the moment you accept."
      />
      {trips.isError ? (
        <ErrorState error={trips.error} onRetry={() => void trips.refetch()} />
      ) : loading ? (
        <ListSkeleton />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-7" />}
          title="No requests waiting"
          body="When a shipper requests space on one of your open trips, it shows up here."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {requests.map((s) => (
            <li
              key={s.id}
              className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <PersonLine
                    id={s.shipper.id}
                    name={s.shipper.businessName ?? s.shipper.fullName}
                    trust={s.shipper}
                  />
                  <p className="figures text-sm text-muted">
                    {s.pickupStop.city.name} to {s.dropStop.city.name} · trip on{' '}
                    {formatTripDate(s.trip.departureDate)}
                  </p>
                </div>
                <ShipmentStatusPill status={s.status} />
              </div>
              <p className="text-sm">
                <span className="figures">{formatKg(s.weightKg)}</span> of{' '}
                {goodsCategoryLabel[s.goodsCategory].toLowerCase()}: {s.goodsDescription}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="figures text-sm">
                  You earn{' '}
                  <span className="text-lacquer">{formatMoney(s.pricing.carrierPayoutPaisa)}</span>{' '}
                  ·{' '}
                  <Link
                    to={`/app/my-trips/${s.trip.id}`}
                    className="font-sans font-semibold text-cobalt underline underline-offset-4"
                  >
                    View trip
                  </Link>
                </p>
                <CarrierShipmentActions shipment={s} tripStatus={s.trip.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
