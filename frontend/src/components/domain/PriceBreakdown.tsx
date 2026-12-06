import type { TruckType } from '@/types/api'
import { formatKg, formatMoney, formatRatePerKg } from '@/lib/format'
import { truckTypeShort } from '@/lib/labels'

interface PriceBreakdownProps {
  weightKg: number
  ratePerKgPaisa: number
  freightPaisa: number
  fullTruckEstimatePaisa: number
  savingPaisa: number
  fullTruckType?: TruckType
  distanceKm?: number
}

export function PriceBreakdown(p: PriceBreakdownProps) {
  return (
    <dl className="flex flex-col divide-y divide-dust text-base">
      <div className="flex items-baseline justify-between gap-4 py-2.5">
        <dt>
          Your price
          <span className="block text-sm text-muted figures">
            {formatKg(p.weightKg)} × {formatRatePerKg(p.ratePerKgPaisa)}
          </span>
        </dt>
        <dd className="figures text-xl text-ink">{formatMoney(p.freightPaisa)}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-4 py-2.5">
        <dt>
          Full truck, estimated
          <span className="block text-sm text-muted">
            {p.fullTruckType
              ? `Smallest truck that fits: ${truckTypeShort[p.fullTruckType]}`
              : 'Booking a whole truck'}
            {p.distanceKm ? ` · ~${p.distanceKm.toLocaleString('en-PK')} km` : ''}
          </span>
        </dt>
        <dd className="figures text-muted line-through decoration-chili/60">
          ~{formatMoney(p.fullTruckEstimatePaisa)}
        </dd>
      </div>
      {p.savingPaisa > 0 && (
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="font-semibold text-lacquer">You save, estimated</dt>
          <dd className="figures text-xl text-lacquer">~{formatMoney(p.savingPaisa)}</dd>
        </div>
      )}
    </dl>
  )
}
