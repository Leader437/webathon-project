import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  CircleGauge,
  Inbox,
  PackageCheck,
  Plus,
  Search,
  Truck,
  Wallet,
} from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/States'
import { ShipmentRow, TripRow } from '@/components/domain/Rows'
import '@/features/admin/admin.css'
import { AreaTrend, Sparkline } from '@/features/admin/charts'
import { Card, CountUp, StatCard } from '@/features/admin/ui'
import { useMe } from '@/features/auth/api'
import { usePaymentSummary } from '@/features/payments/api'
import { formatMoney } from '@/lib/format'
import { AlertsStrip } from '@/features/notifications/AlertsStrip'
import { WatchedRoutes } from '@/features/route-alerts/WatchRoute'
import { WaitingLoads } from '@/features/route-alerts/WaitingLoads'
import { useCarrierDashboard, useShipperDashboard } from './api'

const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(`${ym}-15T00:00:00Z`))

const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const num = (n: number) => whole.format(n)

function Greeting({
  role,
  name,
  subtitle,
  action,
}: {
  role: string
  name: string
  subtitle: string
  action: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="adm-eyebrow mb-2 text-lacquer">{role}</p>
        <h1 className="adm-title text-[1.75rem] text-ink md:text-[2.1rem]">
          Salam, {name.split(' ')[0]}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{subtitle}</p>
      </div>
      {action}
    </header>
  )
}

/** Night hero card: one headline number, a trend line and three supporting figures. */
function Hero({
  eyebrow,
  value,
  trend,
  facts,
  className = '',
}: {
  eyebrow: string
  value: number
  trend?: number[]
  facts: [string, string][]
  className?: string
}) {
  return (
    <section className={`adm-hero adm-rise flex flex-col justify-between gap-4 p-6 ${className}`}>
      <div>
        <p className="adm-eyebrow text-white/55">{eyebrow}</p>
        <p className="adm-num mt-4 text-[2.6rem] text-white md:text-[3.1rem]">
          <CountUp value={value} format={formatMoney} />
        </p>
      </div>
      {trend && trend.some(Boolean) && <Sparkline values={trend} />}
      <dl className="grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="truncate text-xs text-white/50 sm:text-sm">{k}</dt>
            <dd className="adm-num mt-1 truncate text-base text-white sm:text-lg">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function SeeAll({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-lacquer hover:underline"
    >
      {children} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  )
}

function CarrierHome({ name }: { name: string }) {
  const dash = useCarrierDashboard()
  const dues = usePaymentSummary()
  if (dash.isPending) return <ListSkeleton />
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
  const d = dash.data
  const owed = Math.max(dues.data?.balancePaisa ?? 0, 0)
  const series = d.earningsByMonth.map((m) => ({ label: m.month, value: m.payoutPaisa }))
  return (
    <>
      <Greeting
        role="Carrier workspace"
        name={name}
        subtitle="What your return trips earned and what needs your attention."
        action={
          <ButtonLink to="/app/my-trips/new">
            <Plus className="size-4" aria-hidden="true" /> Post return trip
          </ButtonLink>
        }
      />
      <AlertsStrip />
      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Hero
          className="md:col-span-2"
          eyebrow="Earned from return trips"
          value={d.totalEarningsPaisa}
          trend={d.earningsByMonth.map((m) => m.payoutPaisa)}
          facts={[
            ['This month', formatMoney(d.monthEarningsPaisa)],
            ['Completed trips', num(d.completedTrips)],
            ['On the road', num(d.activeTrips)],
          ]}
        />
        <StatCard
          label="Requests waiting"
          value={d.pendingRequests}
          icon={Inbox}
          hint={d.pendingRequests ? 'Shippers are waiting for your answer' : 'All answered'}
          tone={d.pendingRequests ? 'warn' : 'default'}
          to="/app/requests"
          delay={60}
        />
        <StatCard
          label="Dues to WapsiLoad"
          value={owed}
          format={formatMoney}
          icon={Wallet}
          hint={
            dues.data?.pendingPaisa
              ? `${formatMoney(dues.data.pendingPaisa)} under review`
              : owed
                ? 'Pay by Easypaisa or JazzCash'
                : 'All paid up'
          }
          tone={owed > 0 ? 'warn' : 'default'}
          to="/app/payments"
          delay={120}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-12">
        <Card
          className="xl:col-span-7"
          title="Earnings by month"
          subtitle="Your payout from delivered loads"
          action={
            d.completedTrips > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-bold text-success">
                <CircleGauge className="size-3.5" aria-hidden="true" />
                {Math.round(d.avgLoadFactor * 100)}% avg load
              </span>
            )
          }
        >
          {series.every((s) => s.value === 0) ? (
            <p className="py-10 text-center text-sm text-muted">
              Your payouts appear here after your first delivery.
            </p>
          ) : (
            <AreaTrend
              data={series}
              formatValue={formatMoney}
              formatLabel={monthLabel}
              ariaLabel="Earnings by month"
              height={220}
            />
          )}
        </Card>
        <Card
          className="xl:col-span-5"
          title="Open trips"
          subtitle="Space shippers can still book"
          action={<SeeAll to="/app/my-trips">All trips</SeeAll>}
        >
          {d.upcomingTrips.length === 0 ? (
            <EmptyState
              icon={<Truck className="size-6" aria-hidden="true" />}
              title="No open trips"
              body="Post your next return trip so shippers can book the free space."
              action={<ButtonLink to="/app/my-trips/new">Post return trip</ButtonLink>}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {d.upcomingTrips.slice(0, 4).map((t) => (
                <TripRow key={t.id} trip={t} to={`/app/my-trips/${t.id}`} />
              ))}
            </ul>
          )}
        </Card>
        <WaitingLoads className="xl:col-span-12" />
      </div>
    </>
  )
}

function ShipperHome({ name }: { name: string }) {
  const dash = useShipperDashboard()
  if (dash.isPending) return <ListSkeleton />
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
  const d = dash.data
  const share = d.totalSpentPaisa + d.totalSavedPaisa
  const savedPct = share ? Math.round((d.totalSavedPaisa / share) * 100) : 0
  return (
    <>
      <Greeting
        role="Shipper workspace"
        name={name}
        subtitle="Your shipments and what sharing trucks has saved you."
        action={
          <ButtonLink to="/app/search">
            <Search className="size-4" aria-hidden="true" /> Find space
          </ButtonLink>
        }
      />
      <AlertsStrip />
      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Hero
          className="md:col-span-2"
          eyebrow="Saved vs full trucks (est.)"
          value={d.totalSavedPaisa}
          facts={[
            ['Spent on freight', formatMoney(d.totalSpentPaisa)],
            ['Cheaper by', `${savedPct}%`],
            ['Shipments', num(d.totalShipments)],
          ]}
        />
        <StatCard
          label="On the way"
          value={d.activeShipments}
          icon={Boxes}
          hint="Requested, accepted or moving"
          to="/app/shipments"
          delay={60}
        />
        <StatCard
          label="Delivered"
          value={d.deliveredShipments}
          icon={PackageCheck}
          hint={`${num(d.totalShipments)} shipments in total`}
          to="/app/shipments"
          delay={120}
        />
      </div>
      <div className="mb-6 empty:hidden">
        <WatchedRoutes />
      </div>
      <Card
        title="Recent shipments"
        subtitle="Newest first"
        action={<SeeAll to="/app/shipments">All shipments</SeeAll>}
      >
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
      </Card>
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
