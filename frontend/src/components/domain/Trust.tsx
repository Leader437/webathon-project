import { Link } from 'react-router-dom'
import { BadgeCheck, Star } from 'lucide-react'
import type { Trust } from '@/types/api'

export function VerifiedBadge({ label = 'Verified carrier' }: { label?: string }) {
  return (
    <span
      title="WapsiLoad checked this carrier's CNIC and vehicle papers"
      className="inline-flex items-center gap-1 rounded-full bg-lacquer-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-lacquer"
    >
      <BadgeCheck className="size-3.5" aria-hidden="true" /> {label}
    </span>
  )
}

/** "★ 4.8 (12)", or a plain "No reviews yet". */
export function Rating({ avg, count }: { avg: number | null; count: number }) {
  if (avg === null || count === 0) return <span className="text-sm text-muted">No reviews yet</span>
  return (
    <span className="figures inline-flex items-center gap-1 text-sm whitespace-nowrap">
      <Star className="size-4 fill-marigold text-[#b98f45]" aria-hidden="true" />
      <span aria-label={`Rated ${avg.toFixed(1)} out of 5 from ${count} reviews`}>
        {avg.toFixed(1)} <span className="text-muted">({count})</span>
      </span>
    </span>
  )
}

/** Name line with the trust facts beside it; links to the public profile when there is one. */
export function PersonLine({
  id,
  name,
  trust,
  className = '',
}: {
  id: string | null
  name: string
  trust: Trust
  className?: string
}) {
  return (
    <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${className}`}>
      {id ? (
        <Link
          to={`/app/people/${id}`}
          className="font-semibold underline decoration-dust underline-offset-4 hover:decoration-ink"
        >
          {name}
        </Link>
      ) : (
        <span className="font-semibold">{name}</span>
      )}
      {trust.verified && <VerifiedBadge />}
      {id && <Rating avg={trust.ratingAvg} count={trust.ratingCount} />}
    </div>
  )
}

/** Five read-only stars for one review. */
export function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={`size-4 ${n <= value ? 'fill-marigold text-[#b98f45]' : 'text-dust'}`}
        />
      ))}
    </span>
  )
}
