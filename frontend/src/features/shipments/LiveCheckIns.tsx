import { MapPin, Radio } from 'lucide-react'
import { Panel } from '@/components/ui/States'
import { useCheckIns } from '@/features/trips/api'
import { formatAgo, formatClock } from '@/lib/format'
import type { Shipment } from '@/types/api'

const FOLLOWABLE = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED']

/** The truck's check-ins for everyone with a booked load on it (refreshes every 20 s). */
export function LiveCheckIns({ s }: { s: Shipment }) {
  const enabled = FOLLOWABLE.includes(s.status)
  const q = useCheckIns(s.trip.id, enabled)
  if (!enabled) return null
  const live = s.status !== 'DELIVERED'
  // After delivery, only show where the truck went while carrying this load.
  const items = (q.data ?? []).filter((c) => !s.deliveredAt || c.createdAt <= s.deliveredAt)

  return (
    <Panel>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Truck check-ins</h2>
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lacquer-50 px-2.5 py-1 text-xs font-semibold text-lacquer">
            <Radio className="size-3.5" aria-hidden="true" /> Live
          </span>
        )}
      </div>
      {q.isPending ? (
        <p className="text-sm text-muted">Loading check-ins…</p>
      ) : q.isError ? (
        <p className="text-sm text-muted">Check-ins are not available right now.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">
          {s.trip.status === 'OPEN'
            ? 'The driver checks in once the trip starts. You will see each city here.'
            : 'No check-ins yet. The driver checks in at each city on the way.'}
        </p>
      ) : (
        <ol
          className="relative flex flex-col gap-4 border-l-2 border-dust pl-5"
          aria-label="Check-ins, newest first"
        >
          {items.map((c, i) => (
            <li key={c.id} className="relative">
              <span
                aria-hidden="true"
                className={`absolute top-1 -left-[27px] grid size-4 place-items-center rounded-full ${i === 0 ? 'bg-lacquer' : 'border-2 border-dust bg-sheet'}`}
              >
                {i === 0 && <MapPin className="size-2.5 text-white" />}
              </span>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className={i === 0 ? 'font-bold' : 'font-semibold'}>{c.city.name}</span>
                <time className="figures text-sm text-muted" dateTime={c.createdAt}>
                  {formatClock(c.createdAt)} · {formatAgo(c.createdAt)}
                </time>
              </p>
              {c.note && <p className="mt-0.5 text-sm text-muted">{c.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
