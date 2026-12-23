import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Boxes,
  CalendarClock,
  Gauge,
  HandCoins,
  KeyRound,
  LifeBuoy,
  LockKeyhole,
  PackageCheck,
  RefreshCw,
  Route as RouteIcon,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { goodsCategoryLabel, shipmentStatusLabel, truckTypeShort } from '@/lib/labels'
import type { ShipmentStatus } from '@/types/api'
import { useAdminOverview } from './api'
import { AreaTrend, BarList, Donut, Sparkline, StackedBar } from './charts'
import { PALETTE } from './palette'
import { ago, delta, moneyCompact, num, numCompact, shortDay } from './format'
import { ACTION_LABEL, targetLink } from './labels'
import { AdminHeader, Card, CountUp, Delta, Segmented, StatCard } from './ui'
import type { OverviewRange } from './types'

const STATUS_COLOR: Record<ShipmentStatus, string> = {
  REQUESTED: 'var(--color-marigold)',
  ACCEPTED: 'var(--color-sky)',
  PICKED_UP: 'var(--color-teal)',
  IN_TRANSIT: 'var(--color-cobalt)',
  DELIVERED: 'var(--color-success)',
  REJECTED: 'var(--color-chili-soft)',
  CANCELLED: 'var(--color-chili)',
  EXPIRED: 'var(--color-dust-deep)',
}

type Metric = 'gmv' | 'shipments' | 'users'

export function OverviewPage() {
  const [days, setDays] = useState<OverviewRange>(30)
  const [metric, setMetric] = useState<Metric>('gmv')
  const navigate = useNavigate()
  const q = useAdminOverview(days)

  if (q.isError)
    return (
      <>
        <AdminHeader eyebrow="Control room" title="Overview" />
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </>
    )

  const d = q.data
  const rangeLabel = `${days} days`

  return (
    <>
      <AdminHeader
        eyebrow="Control room"
        title="Business overview"
        subtitle="Money moved, loads booked and anything that needs a person to step in."
        actions={
          <>
            <Segmented
              label="Time range"
              value={String(days) as '7' | '30' | '90'}
              options={[
                { value: '7', label: '7d' },
                { value: '30', label: '30d' },
                { value: '90', label: '90d' },
              ]}
              onChange={(v) => setDays(Number(v) as OverviewRange)}
            />
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full"
              onClick={() => void q.refetch()}
              icon={<RefreshCw className={`size-4 ${q.isFetching ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </>
        }
      />

      {!d ? (
        <OverviewSkeleton />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Row 1 — money */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <section className="adm-hero adm-rise flex min-h-[220px] flex-col justify-between p-6 sm:col-span-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="adm-eyebrow text-white/55">Delivered value · last {rangeLabel}</p>
                  <p className="adm-num mt-4 text-[2.9rem] text-white md:text-[3.4rem]">
                    <CountUp value={d.kpis.gmvPaisa} format={moneyCompact} />
                  </p>
                </div>
                <Delta value={delta(d.kpis.gmvPaisa, d.kpis.previous.gmvPaisa)} />
              </div>
              <Sparkline values={d.series.map((s) => s.gmvPaisa)} />
              <div className="mt-2 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-sm">
                <div>
                  <p className="text-xs text-white/50 sm:text-sm">Platform commission</p>
                  <p className="adm-num mt-1 text-base whitespace-nowrap text-amber-soft sm:text-lg">
                    {moneyCompact(d.kpis.commissionPaisa)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-white/50 sm:text-sm">Paid to carriers</p>
                  <p className="adm-num mt-1 text-base whitespace-nowrap sm:text-lg">
                    {moneyCompact(d.kpis.carrierPayoutPaisa)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-white/50 sm:text-sm">Cargo moved</p>
                  <p className="adm-num mt-1 text-base whitespace-nowrap sm:text-lg">
                    {numCompact(d.kpis.deliveredKg)} kg
                  </p>
                </div>
              </div>
            </section>
            <StatCard
              label="Deliveries"
              value={d.kpis.deliveredShipments}
              icon={PackageCheck}
              hint={`${num(d.totals.shipments.DELIVERED)} delivered all time`}
              badge={
                <Delta
                  value={delta(d.kpis.deliveredShipments, d.kpis.previous.deliveredShipments)}
                />
              }
              to="/admin/shipments?status=DELIVERED"
              delay={60}
            />
            <StatCard
              label="In the pipeline"
              value={d.totals.pipelinePaisa}
              format={moneyCompact}
              icon={HandCoins}
              hint={`${num(d.totals.shipments.ACCEPTED + d.totals.shipments.PICKED_UP + d.totals.shipments.IN_TRANSIT)} accepted or on the road`}
              to="/admin/shipments?status=IN_TRANSIT"
              delay={120}
            />
          </div>

          {/* Row 2 — marketplace health */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="New shipment requests"
              value={d.kpis.newShipments}
              icon={Boxes}
              hint={`${num(d.totals.shipments.REQUESTED)} waiting for a carrier now`}
              badge={<Delta value={delta(d.kpis.newShipments, d.kpis.previous.newShipments)} />}
              to="/admin/shipments?status=REQUESTED"
              delay={0}
            />
            <StatCard
              label="Live trips"
              value={d.totals.trips.OPEN + d.totals.trips.IN_PROGRESS}
              icon={RouteIcon}
              hint={`${num(d.totals.trips.OPEN)} open · ${num(d.totals.trips.IN_PROGRESS)} on the road`}
              to="/admin/trips?status=OPEN"
              delay={60}
            />
            <StatCard
              label="Space booked on live trips"
              value={
                d.capacity.liveCapacityKg
                  ? Math.round((d.capacity.liveBookedKg / d.capacity.liveCapacityKg) * 100)
                  : 0
              }
              format={(n) => `${n}%`}
              icon={Gauge}
              hint={`${numCompact(d.capacity.liveBookedKg)} of ${numCompact(d.capacity.liveCapacityKg)} kg`}
              delay={120}
            />
            <StatCard
              label="New users"
              value={d.kpis.newUsers}
              icon={UserPlus}
              hint={`${num(d.totals.users.shippers)} shippers · ${num(d.totals.users.carriers)} carriers`}
              badge={<Delta value={delta(d.kpis.newUsers, d.kpis.previous.newUsers)} />}
              to="/admin/users"
              delay={180}
            />
          </div>

          {/* Row 3 — trend + attention */}
          <div className="grid gap-5 xl:grid-cols-12">
            <Card
              className="xl:col-span-8"
              title="Daily activity"
              subtitle={`${shortDay(d.range.from)} – ${shortDay(d.range.to)}, Pakistan time`}
              action={
                <Segmented<Metric>
                  label="Metric"
                  value={metric}
                  onChange={setMetric}
                  options={[
                    { value: 'gmv', label: 'Value' },
                    { value: 'shipments', label: 'Requests' },
                    { value: 'users', label: 'Sign-ups' },
                  ]}
                />
              }
            >
              <AreaTrend
                ariaLabel={
                  metric === 'gmv'
                    ? 'Delivered value per day'
                    : metric === 'shipments'
                      ? 'Shipment requests per day'
                      : 'New users per day'
                }
                data={d.series.map((s) => ({
                  label: s.date,
                  value:
                    metric === 'gmv'
                      ? s.gmvPaisa
                      : metric === 'shipments'
                        ? s.newShipments
                        : s.newUsers,
                }))}
                formatValue={metric === 'gmv' ? moneyCompact : (n) => numCompact(Math.round(n))}
                formatLabel={shortDay}
                color={
                  metric === 'gmv'
                    ? 'var(--color-lacquer)'
                    : metric === 'shipments'
                      ? 'var(--color-marigold)'
                      : 'var(--color-cobalt)'
                }
              />
            </Card>
            <Card
              className="xl:col-span-4"
              title="Needs attention"
              subtitle="Things a person should look at"
            >
              <ul className="flex flex-col gap-2.5">
                {[
                  {
                    n: d.attention.otpLocked,
                    icon: KeyRound,
                    title: 'Delivery code locked',
                    body: '5 wrong codes at the door. Reset the code once the receiver is confirmed.',
                    to: '/admin/shipments?otpLocked=true',
                  },
                  {
                    n: d.attention.pendingPayments,
                    icon: Wallet,
                    title: 'Payments to verify',
                    body: 'Carriers sent dues by Easypaisa or JazzCash. Check each screenshot.',
                    to: '/admin/payments?tab=payments&status=PENDING',
                  },
                  {
                    n: d.attention.openTickets,
                    icon: LifeBuoy,
                    title: 'Problem reports to answer',
                    body: 'Shippers and carriers wrote to support.',
                    to: '/admin/tickets',
                  },
                  {
                    n: d.attention.passwordResets,
                    icon: LockKeyhole,
                    title: 'Forgotten passwords',
                    body: 'They cannot log in until you send a link by WhatsApp.',
                    to: '/admin/password-resets',
                  },
                  {
                    n: d.attention.pendingVerifications,
                    icon: BadgeCheck,
                    title: 'Carrier papers to check',
                    body: 'Compare the CNIC and vehicle papers with the account.',
                    to: '/admin/verifications',
                  },
                  {
                    n: d.attention.staleRequests,
                    icon: AlertTriangle,
                    title: 'Requests waiting over 48 h',
                    body: 'Shippers are still waiting for the carrier to answer.',
                    to: '/admin/shipments?status=REQUESTED',
                  },
                  {
                    n: d.attention.overdueTrips,
                    icon: CalendarClock,
                    title: 'Trips past departure, not started',
                    body: 'Departure date passed while the trip is still open.',
                    to: '/admin/trips?status=OPEN',
                  },
                ]
                  // Waiting work first; the empty queues stay visible below it.
                  .sort((a, b) => Number(b.n > 0) - Number(a.n > 0))
                  .map((a) => (
                    <li key={a.title}>
                      <Link
                        to={a.to}
                        className={`group flex items-start gap-3 rounded-2xl border p-3.5 transition-colors ${a.n ? 'border-marigold/40 bg-marigold-50/60 hover:border-marigold' : 'border-ink/[0.06] hover:border-ink/15'}`}
                      >
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-full ${a.n ? 'bg-marigold text-ink' : 'bg-ink/[0.05] text-muted'}`}
                        >
                          <a.icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-ink">{a.title}</span>
                            <span className="adm-num text-xl text-ink">{a.n}</span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-muted">
                            {a.body}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </Card>
          </div>

          {/* Row 4 — pipeline + goods */}
          <div className="grid gap-5 xl:grid-cols-12">
            <Card
              className="xl:col-span-7"
              title="Shipments by status"
              subtitle={`${num(d.totals.shipments.total)} shipments all time · click a status to see them`}
            >
              <StackedBar
                segments={(Object.keys(STATUS_COLOR) as ShipmentStatus[]).map((s) => ({
                  key: s,
                  label: shipmentStatusLabel[s],
                  value: d.totals.shipments[s],
                  color: STATUS_COLOR[s],
                }))}
                onSelect={(s) => navigate(`/admin/shipments?status=${s}`)}
              />
            </Card>
            <Card
              className="xl:col-span-5"
              title="What is being shipped"
              subtitle="Active and delivered shipments by goods type"
            >
              {d.goodsMix.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">No shipments yet.</p>
              ) : (
                <Donut
                  centerLabel="shipments"
                  slices={d.goodsMix.slice(0, 6).map((g, i) => ({
                    key: g.category,
                    label: goodsCategoryLabel[g.category],
                    value: g.shipments,
                    color: PALETTE[i],
                  }))}
                />
              )}
            </Card>
          </div>

          {/* Row 5 — leaderboards */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Busiest lanes" subtitle="Pickup → drop, by shipments">
              <BarList
                empty="No bookings yet."
                rows={d.topRoutes.map((r) => ({
                  key: `${r.from}-${r.to}`,
                  label: `${r.from} → ${r.to}`,
                  value: r.shipments,
                  display: `${r.shipments}`,
                  sub: `${numCompact(r.weightKg)} kg · ${moneyCompact(r.gmvPaisa)} delivered`,
                }))}
              />
            </Card>
            <Card title="Top carriers" subtitle="By payout on delivered shipments">
              <BarList
                color="var(--color-marigold)"
                empty="No deliveries yet."
                rows={d.topCarriers.map((c) => ({
                  key: c.id,
                  label: (
                    <Link to={`/admin/users/${c.id}`} className="hover:text-lacquer">
                      {c.businessName ?? c.fullName}
                    </Link>
                  ),
                  value: c.payoutPaisa,
                  display: moneyCompact(c.payoutPaisa),
                  sub: `${c.delivered} deliveries`,
                }))}
              />
            </Card>
            <Card title="Fleet on the platform" subtitle="Trips posted by truck type">
              <BarList
                color="var(--color-teal)"
                empty="No trips yet."
                rows={d.truckMix.map((t) => ({
                  key: t.truckType,
                  label: truckTypeShort[t.truckType],
                  value: t.trips,
                  display: `${t.trips} trips`,
                }))}
              />
            </Card>
          </div>

          {/* Row 6 — people + recent actions */}
          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="xl:col-span-4" title="People" subtitle="Accounts on the platform">
              <div className="flex items-center gap-4">
                <span className="grid size-12 place-items-center rounded-2xl bg-lacquer-50 text-lacquer">
                  <Users className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <p className="adm-num text-3xl text-ink">{num(d.totals.users.total)}</p>
                  <p className="text-xs text-muted">total accounts</p>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Shippers', d.totals.users.shippers, '/admin/users?role=SHIPPER'],
                  ['Carriers', d.totals.users.carriers, '/admin/users?role=CARRIER'],
                  ['Admins', d.totals.users.admins, '/admin/users?role=ADMIN'],
                  ['Suspended', d.totals.users.suspended, '/admin/users?status=suspended'],
                ].map(([k, v, to]) => (
                  <Link
                    key={k}
                    to={to as string}
                    className="rounded-xl border border-ink/[0.06] px-3 py-2.5 transition-colors hover:border-lacquer/30"
                  >
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="adm-num mt-1 text-xl text-ink">{num(v as number)}</dd>
                  </Link>
                ))}
              </dl>
            </Card>
            <Card
              className="xl:col-span-8"
              title="Recent admin actions"
              subtitle="Every change made from this panel"
              action={
                <Link
                  to="/admin/audit"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-lacquer hover:underline"
                >
                  Audit log <ArrowRight className="size-3.5" />
                </Link>
              }
            >
              {d.recentActions.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  No actions yet. Suspensions, cancellations and code resets will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-ink/[0.06]">
                  {d.recentActions.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span className="adm-mono shrink-0 rounded-md bg-limewash px-2 py-1 font-bold text-ink">
                        {ACTION_LABEL[a.action]}
                      </span>
                      <Link
                        to={targetLink(a)}
                        className="min-w-0 flex-1 truncate text-sm font-semibold text-lacquer hover:underline"
                      >
                        {a.targetLabel ?? a.targetType.toLowerCase()}
                      </Link>
                      <span className="hidden truncate text-xs text-muted sm:block">
                        by {a.admin?.fullName ?? 'deleted admin'}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{ago(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <p className="text-center text-xs text-muted">
            All-time delivered value {moneyCompact(d.totals.allTimeGmvPaisa)} · commission earned{' '}
            {moneyCompact(d.totals.allTimeCommissionPaisa)} · collected{' '}
            {moneyCompact(d.totals.collectedPaisa)} ·{' '}
            <Link to="/admin/payments" className="font-semibold text-lacquer hover:underline">
              {moneyCompact(d.totals.outstandingPaisa)} outstanding
            </Link>
          </p>
        </div>
      )}
    </>
  )
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-5" role="status" aria-label="Loading overview">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-[220px] rounded-[18px] sm:col-span-2" />
        <Skeleton className="h-[220px] rounded-[18px]" />
        <Skeleton className="h-[220px] rounded-[18px]" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[148px] rounded-[18px]" />
        ))}
      </div>
      <Skeleton className="h-[320px] rounded-[18px]" />
    </div>
  )
}
