import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/features/admin/ui'
import { formatKg, formatTripDate } from '@/lib/format'
import { todayPk } from '@/lib/validation'
import { useRouteDemand } from './api'

/** Carrier home: routes where shippers are waiting for a truck. Hidden while there is no demand. */
export function WaitingLoads({ className = '' }: { className?: string }) {
  const { data } = useRouteDemand()
  if (!data?.length) return null
  return (
    <Card
      className={className}
      title="Loads waiting for a truck"
      subtitle="Shippers searched these routes and found nothing. Post a trip and they are told at once."
    >
      <ul className="divide-y divide-dust">
        {data.slice(0, 6).map((d) => {
          const date = d.dateFrom > todayPk() ? d.dateFrom : todayPk()
          return (
            <li
              key={`${d.origin.id}-${d.destination.id}`}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-semibold">
                  {d.origin.name} to {d.destination.name}
                </p>
                <p className="figures text-sm text-muted">
                  {formatKg(d.weightKg)} from {d.shippers}{' '}
                  {d.shippers === 1 ? 'shipper' : 'shippers'}, {formatTripDate(d.dateFrom)} to{' '}
                  {formatTripDate(d.dateTo)}
                </p>
              </div>
              <ButtonLink
                variant="secondary"
                size="sm"
                to={`/app/my-trips/new?from=${d.origin.id}&to=${d.destination.id}&date=${date}`}
              >
                Post this trip
              </ButtonLink>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
