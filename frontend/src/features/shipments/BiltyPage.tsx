import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { Button } from '@/components/ui/Button'
import { ErrorState, ListSkeleton } from '@/components/ui/States'
import {
  formatDay,
  formatKg,
  formatMoney,
  formatRatePerKg,
  formatTripDate,
  phoneLocal,
} from '@/lib/format'
import { goodsCategoryLabel, truckTypeLabel } from '@/lib/labels'
import type { PartySummary } from '@/types/api'
import { useShipment } from './api'

function Cell({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`border-r border-b border-ink/30 px-3 py-2.5 ${className}`}>
      <p className="text-xs text-muted">{label}</p>
      <div className="mt-0.5 break-words">{children}</div>
    </div>
  )
}

const Party = ({ p }: { p: PartySummary }) => (
  <>
    <p className="font-semibold">{p.businessName ?? p.fullName}</p>
    {p.businessName && <p>{p.fullName}</p>}
    {p.phone && <p className="figures">{phoneLocal(p.phone)}</p>}
  </>
)

/**
 * The consignment note a driver carries. It never prints the delivery code:
 * the code belongs to the receiver, and this sheet travels with the driver.
 */
export function BiltyPage() {
  const { id = '' } = useParams()
  const shipment = useShipment(id)
  if (shipment.isPending)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <ListSkeleton rows={2} />
      </div>
    )
  if (shipment.isError)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <ErrorState error={shipment.error} onRetry={() => void shipment.refetch()} />
      </div>
    )
  const s = shipment.data
  const back = `/app/shipments/${s.id}`

  if (!s.acceptedAt)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <p className="mb-3">The bilty is ready once the carrier accepts the booking.</p>
        <Link to={back} className="font-semibold text-cobalt underline underline-offset-4">
          Back to the shipment
        </Link>
      </div>
    )

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 print:max-w-none print:p-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={back} className="text-sm font-semibold text-cobalt">
          Back to the shipment
        </Link>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </div>
      <article className="bg-white p-5 text-[15px] text-ink shadow-[var(--shadow-float)] sm:p-8 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark className="size-11" />
            <div>
              <h1 className="text-xl font-extrabold">Bilty (consignment note)</h1>
              <p className="text-sm text-muted">Booked through WapsiLoad</p>
            </div>
          </div>
          <div className="text-right">
            <p className="figures text-xl">{s.referenceCode}</p>
            <p className="figures text-sm text-muted">Accepted {formatDay(s.acceptedAt)}</p>
          </div>
        </header>
        <div className="grid border-t border-l border-ink/30 sm:grid-cols-2 print:grid-cols-2">
          <Cell label="Sender">
            <Party p={s.shipper} />
          </Cell>
          <Cell label="Carrier">
            <Party p={s.carrier} />
          </Cell>
          <Cell label={`Pickup in ${s.pickupStop.city.name}`}>{s.pickupAddress}</Cell>
          <Cell label={`Delivery in ${s.dropStop.city.name}`}>{s.dropAddress}</Cell>
          <Cell label="Receiver">
            <p className="font-semibold">{s.receiverName}</p>
            <p className="figures">{phoneLocal(s.receiverPhone)}</p>
          </Cell>
          <Cell label="Truck">
            <p className="figures">{s.trip.truckRegNo}</p>
            <p>{truckTypeLabel[s.trip.truckType]}</p>
            <p className="figures">Departs {formatTripDate(s.trip.departureDate)}</p>
          </Cell>
          <Cell label="Goods" className="sm:col-span-2 print:col-span-2">
            {goodsCategoryLabel[s.goodsCategory]}: {s.goodsDescription}
            {s.notes && <p className="mt-1 text-sm">Note: {s.notes}</p>}
          </Cell>
          <Cell label="Weight">
            <p className="figures text-lg">{formatKg(s.weightKg)}</p>
          </Cell>
          <Cell label="Freight">
            <p className="figures text-lg">{formatMoney(s.pricing.freightPaisa)}</p>
            <p className="figures text-sm text-muted">
              {formatRatePerKg(s.pricing.ratePerKgPaisa)},{' '}
              {s.freightPaidAt ? `paid ${formatDay(s.freightPaidAt)}` : 'to pay'}
            </p>
          </Cell>
        </div>
        <div className="mt-14 grid grid-cols-3 gap-5 text-sm">
          {['Sender', 'Driver', 'Receiver'].map((who) => (
            <div key={who} className="border-t border-ink/60 pt-1.5">
              {who}'s signature
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs text-muted">
          The driver confirms delivery with a 6-digit code held by the receiver. The code is not on
          this paper.
        </p>
      </article>
    </div>
  )
}
