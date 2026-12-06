import type { City } from '@/types/api'

export interface RouteStopView {
  key: string | number
  city: City
  /** Inside the shipper's segment (pickup..drop). */
  inSegment?: boolean
  isPickup?: boolean
  isDrop?: boolean
  /** Tracking: stop already passed / current. */
  passed?: boolean
  current?: boolean
  meta?: string
}

/** Compact one-line route for lists: Lahore — Multan — Karachi, segment in bold. */
export function RouteInline({
  stops,
  className = '',
}: {
  stops: RouteStopView[]
  className?: string
}) {
  const hasSegment = stops.some((s) => s.inSegment)
  return (
    <p className={`flex flex-wrap items-center gap-x-1.5 font-semibold ${className}`}>
      {stops.map((s, i) => (
        <span key={s.key} className="flex items-center gap-1.5">
          {i > 0 && (
            <span
              aria-hidden="true"
              className={`h-0.5 w-4 rounded-full ${hasSegment && s.inSegment && stops[i - 1].inSegment ? 'bg-cobalt' : 'bg-dust'}`}
            />
          )}
          <span className={hasSegment && !s.inSegment ? 'text-muted font-medium' : ''}>
            {s.city.name}
          </span>
        </span>
      ))}
    </p>
  )
}

/** Vertical route with stop nodes, Urdu names and optional meta (tracking, trip detail). */
export function RouteLine({ stops }: { stops: RouteStopView[] }) {
  const hasSegment = stops.some((s) => s.inSegment)
  return (
    <ol className="flex flex-col" aria-label="Route stops in order">
      {stops.map((s, i) => {
        const dim = hasSegment && !s.inSegment
        const lineActive =
          i < stops.length - 1 && (hasSegment ? s.inSegment && stops[i + 1].inSegment : true)
        const filled = s.passed || s.isPickup || s.isDrop || (!hasSegment && s.passed === undefined)
        return (
          <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
            {i < stops.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute top-4 left-[7px] h-full w-0.5 ${lineActive ? 'bg-cobalt' : 'bg-dust'} ${s.passed === false ? 'opacity-40' : ''}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2 ${
                dim
                  ? 'border-dust bg-sheet'
                  : filled
                    ? 'border-cobalt bg-cobalt'
                    : 'border-cobalt bg-sheet'
              }`}
            >
              {s.current && (
                <span className="absolute inline-flex size-4 animate-ping rounded-full bg-cobalt/40" />
              )}
            </span>
            <div
              className={`flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 ${dim ? 'text-muted' : ''}`}
            >
              <div className="flex flex-col">
                <span className="font-semibold">
                  {s.city.name}
                  {s.isPickup && (
                    <span className="ml-2 text-sm font-medium text-cobalt">Pickup</span>
                  )}
                  {s.isDrop && (
                    <span className="ml-2 text-sm font-medium text-cobalt">Drop-off</span>
                  )}
                </span>
                <span lang="ur" dir="rtl" className="font-urdu text-sm text-muted">
                  {s.city.nameUr}
                </span>
              </div>
              {s.meta && <span className="figures text-sm text-muted">{s.meta}</span>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
