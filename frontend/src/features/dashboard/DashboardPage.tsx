import { Plus, Search } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Panel } from '@/components/ui/States'
import { ShipmentRow, Stat, TripRow } from '@/components/domain/Rows'
import { useMe } from '@/features/auth/api'
import { formatMoney } from '@/lib/format'
import { AlertsStrip } from '@/features/notifications/AlertsStrip'
import { useCarrierDashboard, useShipperDashboard } from './api'

const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(`${ym}-15T00:00:00Z`))

function EarningsChart({ data }: { data: { month: string; payoutPaisa: number }[] }) {
  const max = Math.max(...data.map((d) => d.payoutPaisa), 1)
  const empty = data.every((d) => d.payoutPaisa === 0)
  return (
    <figure>
      <figcaption className="mb-4 text-lg font-bold">Earnings by month</figcaption>
      {empty && (
        <p className="mb-3 text-sm text-muted">
          Your payouts appear here after your first delivery.
        </p>
      )}
      <div className="flex h-44 items-stretch gap-2 sm:gap-4" role="list">
        {data.map((d, i) => (
          <div
            key={d.month}
            className="flex flex-1 flex-col items-center gap-2"
            role="listitem"
            aria-label={`${monthLabel(d.month)}: ${formatMoney(d.payoutPaisa)}`}
          >
            <span className="figures text-xs text-muted">
              {d.payoutPaisa ? `${Math.round(d.payoutPaisa / 100000)}k` : '0'}
            </span>
            <div className="flex w-full flex-1 items-end justify-center border-b border-dust">
              <div
                className={`w-full max-w-12 rounded-t-[3px] ${i === data.length - 1 ? 'bg-marigold' : 'bg-lacquer/80'}`}
                style={{
                  height: d.payoutPaisa ? `${Math.max((d.payoutPaisa / max) * 100, 4)}%` : 0,
                }}
              />
            </div>
            <span className="text-xs text-muted">{monthLabel(d.month)}</span>
          </div>
        ))}
      </div>
    </figure>
  )
}

function CarrierHome({ name }: { name: string }) {
  const dash = useCarrierDashboard()
  if (dash.isPending) return <ListSkeleton />
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
  const d = dash.data
  return (
    <>
      <PageHeader
        title={`Salam, ${name.split(' ')[0]}`}
        subtitle="What your return trips earned and what needs your attention."
        action={
          <ButtonLink to="/app/my-trips/new">
            <Plus className="size-4" aria-hidden="true" /> Post return trip
          </ButtonLink>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Earned from return trips"
          value={formatMoney(d.totalEarningsPaisa)}
          tone="lacquer"
        />
        <Stat label="This month" value={formatMoney(d.monthEarningsPaisa)} />
        <Stat
          label="Average load"
          value={`${Math.round(d.avgLoadFactor * 100)}%`}
          hint={`${d.completedTrips} completed trips`}
        />
        <Stat
          label="Requests waiting"
          value={String(d.pendingRequests)}
          hint={d.activeTrips ? `${d.activeTrips} trip on the road` : undefined}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="mb-3 text-lg font-bold">
            Open trips
          </h2>
          {d.upcomingTrips.length === 0 ? (
            <EmptyState
              title="No open trips"
              body="Post your next return trip so shippers can book the free space."
              action={<ButtonLink to="/app/my-trips/new">Post return trip</ButtonLink>}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {d.upcomingTrips.map((t) => (
                <TripRow key={t.id} trip={t} to={`/app/my-trips/${t.id}`} />
              ))}
            </ul>
          )}
        </section>
        <Panel>
          <EarningsChart data={d.earningsByMonth} />
        </Panel>
      </div>
    </>
  )
}

function ShipperHome({ name }: { name: string }) {
  const dash = useShipperDashboard()
  if (dash.isPending) return <ListSkeleton />
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
  const d = dash.data
  return (
    <>
      <PageHeader
        title={`Salam, ${name.split(' ')[0]}`}
        subtitle="Your shipments and what sharing trucks has saved you."
        action={
          <ButtonLink to="/app/search">
            <Search className="size-4" aria-hidden="true" /> Find space
          </ButtonLink>
        }
      />
      <AlertsStrip />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Saved vs full trucks (est.)"
          value={formatMoney(d.totalSavedPaisa)}
          tone="lacquer"
        />
        <Stat label="Spent on freight" value={formatMoney(d.totalSpentPaisa)} />
        <Stat label="Active shipments" value={String(d.activeShipments)} />
        <Stat
          label="Delivered"
          value={String(d.deliveredShipments)}
          hint={`${d.totalShipments} shipments in total`}
        />
      </div>
      <section aria-labelledby="recent-h">
        <h2 id="recent-h" className="mb-3 text-lg font-bold">
          Recent shipments
        </h2>
        {d.recentShipments.length === 0 ? (
          <EmptyState
            title="No shipments yet"
            body="Find a truck already going your way and book space for your goods."
            action={<ButtonLink to="/app/search">Find space</ButtonLink>}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {d.recentShipments.map((s) => (
              <ShipmentRow key={s.id} shipment={s} to={`/app/shipments/${s.id}`} />
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function DashboardPage() {
  const { data: me } = useMe()
  if (!me) return null
  return me.role === 'CARRIER' ? (
    <CarrierHome name={me.fullName} />
  ) : (
    <ShipperHome name={me.fullName} />
  )
}
