import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { Rating, Stars, VerifiedBadge } from '@/components/domain/Trust'
import { ErrorState, ListSkeleton, Panel } from '@/components/ui/States'
import { http } from '@/lib/http'
import { formatDay } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import type { PublicProfile } from '@/types/api'

/** What a shipper or carrier can judge the other side by. No phone or email here. */
export function ProfilePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const profile = useQuery({
    queryKey: qk.profile(id),
    queryFn: () => http.get<PublicProfile>(`/users/${id}/profile`),
  })
  if (profile.isPending) return <ListSkeleton rows={2} />
  if (profile.isError)
    return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
  const p = profile.data
  const carrier = p.role === 'CARRIER'
  const facts: [string, string][] = [
    [carrier ? 'Trips completed' : 'Loads delivered', String(p.completedCount)],
    ['Home city', p.homeCity ?? 'Not set'],
    ['On WapsiLoad since', formatDay(p.memberSince)],
  ]
  return (
    <>
      <header className="mb-6 flex flex-col items-start gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-sm font-semibold text-cobalt"
        >
          Back
        </button>
        <h1 className="font-display text-2xl break-words md:text-4xl">
          {p.businessName ?? p.fullName}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-muted">
            {p.businessName ? `${p.fullName}, ` : ''}
            {carrier ? 'carrier' : 'shipper'}
          </span>
          {p.verified && <VerifiedBadge />}
          <Rating avg={p.ratingAvg} count={p.ratingCount} />
        </div>
      </header>
      <div className="grid gap-5 lg:grid-cols-[320px_1fr] lg:items-start">
        <Panel>
          <dl className="flex flex-col divide-y divide-dust">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <dt className="text-muted">{k}</dt>
                <dd className="figures">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <section aria-labelledby="reviews-h">
          <h2 id="reviews-h" className="mb-3 text-lg font-bold">
            Reviews
          </h2>
          {p.reviews.length === 0 ? (
            <p className="rounded-[var(--radius-panel)] border border-dashed border-dust p-5 text-muted">
              No reviews yet. Only people who finished a delivery together can write one.
            </p>
          ) : (
            <ul className="divide-y divide-dust rounded-[var(--radius-panel)] border border-dust bg-sheet">
              {p.reviews.map((r) => (
                <li key={r.id} className="p-4 md:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2.5">
                      <Stars value={r.rating} />
                      <span className="font-semibold">{r.author}</span>
                    </span>
                    <time className="figures text-sm text-muted" dateTime={r.createdAt}>
                      {formatDay(r.createdAt)}
                    </time>
                  </div>
                  {r.comment && <p className="mt-2 max-w-prose break-words">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
