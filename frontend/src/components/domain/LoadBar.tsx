import { formatKg } from '@/lib/format'

interface LoadBarProps {
  capacityKg: number
  bookedKg: number
  pendingKg?: number
  size?: 'sm' | 'md' | 'lg'
  showLegend?: boolean
}

const heights = { sm: 'h-3', md: 'h-5', lg: 'h-8' }

/** The truck bed: booked cargo (solid marigold), requested (hatched), free space (dashed). */
export function LoadBar({
  capacityKg,
  bookedKg,
  pendingKg = 0,
  size = 'md',
  showLegend = true,
}: LoadBarProps) {
  const cap = Math.max(capacityKg, 1)
  const booked = Math.min(bookedKg, cap)
  const pending = Math.min(pendingKg, cap - booked)
  const free = Math.max(cap - bookedKg, 0)
  const bookedPct = (booked / cap) * 100
  const pendingPct = (pending / cap) * 100
  const ticks = Math.floor(cap / 500)
  const showTicks = size !== 'sm' && ticks > 1 && ticks <= 80

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="meter"
        aria-label="Truck load"
        aria-valuemin={0}
        aria-valuemax={capacityKg}
        aria-valuenow={bookedKg}
        aria-valuetext={`${formatKg(bookedKg)} booked of ${formatKg(capacityKg)}, ${formatKg(free)} free`}
        className={`relative w-full overflow-hidden rounded-[var(--radius-bed)] border border-dashed border-ink/25 bg-sheet ${heights[size]}`}
      >
        <div
          className="absolute inset-y-0 left-0 bg-marigold transition-[width] duration-300 ease-out"
          style={{ width: `${bookedPct}%` }}
        />
        {pendingPct > 0 && (
          <div
            className="absolute inset-y-0 transition-[left,width] duration-300 ease-out"
            style={{
              left: `${bookedPct}%`,
              width: `${pendingPct}%`,
              backgroundImage:
                'repeating-linear-gradient(135deg, var(--color-marigold) 0 4px, transparent 4px 8px)',
              opacity: 0.7,
            }}
          />
        )}
        {showTicks &&
          Array.from({ length: ticks - 1 }, (_, i) => (
            <span
              key={i}
              className="absolute inset-y-0 w-px bg-ink/10"
              style={{ left: `${(((i + 1) * 500) / cap) * 100}%` }}
              aria-hidden="true"
            />
          ))}
      </div>
      {showLegend && (
        <p className="figures flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
          <span>
            <span className="text-ink">{formatKg(bookedKg)}</span> booked
          </span>
          {pendingKg > 0 && (
            <span>
              <span className="text-ink">{formatKg(pendingKg)}</span> requested
            </span>
          )}
          <span>
            <span className="text-lacquer">{formatKg(free)}</span> free
          </span>
        </p>
      )}
    </div>
  )
}
