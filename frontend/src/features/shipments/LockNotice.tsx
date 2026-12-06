import type { ReactNode } from 'react'
import { LockKeyhole } from 'lucide-react'
import { formatClock, formatCountdown } from '@/lib/format'
import { useCountdown } from '@/lib/useCountdown'

/**
 * Live countdown for a delivery locked after 5 wrong codes. Renders nothing
 * once the lock has run out (or when there is none).
 */
export function LockNotice({
  until,
  title = 'Delivery locked: 5 wrong codes entered',
  children,
  className = '',
}: {
  until: string | null | undefined
  title?: string
  children?: ReactNode
  className?: string
}) {
  const left = useCountdown(until)
  if (!until || left <= 0) return null
  return (
    // Not a live region: the timer ticks every second and would flood screen readers.
    <div
      className={`flex items-start gap-3 rounded-[var(--radius-control)] border border-chili/30 bg-chili-50 px-4 py-3 text-ink ${className}`}
    >
      <LockKeyhole className="mt-0.5 size-5 shrink-0 text-chili" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-bold">
          {title}
          <span
            className="figures text-lg text-chili"
            aria-label={`${Math.ceil(left / 60)} minutes left`}
          >
            {formatCountdown(left)}
          </span>
        </p>
        <p className="mt-0.5 text-sm text-muted">
          The driver can try a code again at{' '}
          <span className="figures font-semibold text-ink">{formatClock(until)}</span>.
        </p>
        {children}
      </div>
    </div>
  )
}

/** Small inline "Locked · 24:10" tag for action rows. */
export function LockTag({ until }: { until: string | null | undefined }) {
  const left = useCountdown(until)
  if (!until || left <= 0) return null
  return (
    <span className="figures inline-flex items-center gap-1 rounded-full bg-chili-50 px-2.5 py-1 text-xs font-semibold text-chili">
      <LockKeyhole className="size-3.5" aria-hidden="true" />
      Locked · {formatCountdown(left)}
    </span>
  )
}
