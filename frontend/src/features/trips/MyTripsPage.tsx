import { useState } from 'react'
import { Plus, Route as RouteIcon } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui/States'
import { TripRow } from '@/components/domain/Rows'
import { useMyTrips } from './api'

const TABS = [
  { key: 'OPEN', label: 'Open' },
  { key: 'IN_PROGRESS', label: 'On the road' },
  { key: 'COMPLETED,CANCELLED', label: 'Past' },
] as const

export function MyTripsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('OPEN')
  const trips = useMyTrips(tab)

  return (
    <>
      <PageHeader
        title="Your return trips"
        action={
          <ButtonLink to="/app/my-trips/new" className="hidden sm:inline-flex">
            <Plus className="size-4" aria-hidden="true" /> Post return trip
          </ButtonLink>
        }
      />
      <div
        role="tablist"
        aria-label="Trip status"
        className="mb-5 flex gap-1 rounded-[var(--radius-control)] bg-ink/5 p-1 sm:inline-flex"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-10 flex-1 rounded-[5px] px-4 text-sm font-semibold transition-colors ${
              tab === t.key ? 'bg-sheet text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {trips.isPending ? (
        <ListSkeleton />
      ) : trips.isError ? (
        <ErrorState error={trips.error} onRetry={() => void trips.refetch()} />
      ) : trips.data.length === 0 ? (
        <EmptyState
          icon={<RouteIcon className="size-7" />}
          title={tab === 'OPEN' ? 'No open return trips' : 'Nothing here yet'}
          body={
            tab === 'OPEN'
              ? 'Post your next return trip so shippers on your route can book the free space.'
              : 'Trips you start or finish will show up here.'
          }
          action={
            tab === 'OPEN' ? (
              <ButtonLink to="/app/my-trips/new">Post return trip</ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {trips.data.map((trip) => (
            <TripRow key={trip.id} trip={trip} to={`/app/my-trips/${trip.id}`} />
          ))}
        </ul>
      )}
    </>
  )
}
