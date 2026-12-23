import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, ExternalLink, KeyRound, ShieldCheck, UserX } from 'lucide-react'
import { ShipmentStatusPill, TripStatusPill } from '@/components/domain/StatusPill'
import { Button } from '@/components/ui/Button'
import { ErrorState, ListSkeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { goodsCategoryLabel, shipmentStatusLabel, truckTypeLabel } from '@/lib/labels'
import { formatRatePerKg } from '@/lib/format'
import {
  adminProofUrl,
  useAdminCancelShipment,
  useAdminCancelTrip,
  useAdminResetOtp,
  useAdminShipment,
  useAdminTrip,
  useAdminUser,
  useSetUserStatus,
} from './api'
import { moneyCompact, num, onDay, phoneLocal, shortDay, when } from './format'
import { ActionTag, LockedTag, MiniLoad, RouteText } from './ListPages'
import { VerifiedBadge } from '@/components/domain/Trust'
import type { AdminAction, AdminShipment, AdminTrip } from './types'
import {
  ActiveBadge,
  Avatar,
  Card,
  type Column,
  DataTable,
  Facts,
  Person,
  ReasonDialog,
  RoleBadge,
} from './ui'

function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  )
}

function Loading({ error, retry }: { error: unknown; retry: () => void }) {
  return error ? <ErrorState error={error} onRetry={retry} /> : <ListSkeleton rows={3} />
}

function ActionsHistory({ actions }: { actions: AdminAction[] }) {
  return (
    <Card title="Admin history" subtitle="Changes made from this panel">
      {actions.length === 0 ? (
        <p className="text-sm text-muted">No admin actions on this record.</p>
      ) : (
        <ol className="relative flex flex-col gap-4 border-l border-ink/10 pl-5">
          {actions.map((a) => (
            <li key={a.id} className="relative">
              <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-sheet bg-lacquer" />
              <div className="flex flex-wrap items-center gap-2">
                <ActionTag action={a.action} />
                <span className="text-xs text-muted">
                  {when(a.createdAt)} · {a.admin?.fullName ?? 'deleted admin'}
                </span>
              </div>
              {a.reason && <p className="mt-1 text-sm text-ink/80">“{a.reason}”</p>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

const tripColumns: Column<AdminTrip>[] = [
  { key: 'route', header: 'Route', cell: (t) => <RouteText route={t.route} /> },
  { key: 'date', header: 'Departs', cell: (t) => shortDay(t.departureDate) },
  {
    key: 'load',
    header: 'Load',
    cell: (t) => <MiniLoad booked={t.bookedKg} capacity={t.capacityKg} />,
  },
  { key: 'status', header: 'Status', cell: (t) => <TripStatusPill status={t.status} /> },
]

const shipmentColumns: Column<AdminShipment>[] = [
  {
    key: 'ref',
    header: 'Reference',
    cell: (s) => <span className="adm-mono font-bold">{s.referenceCode}</span>,
  },
  { key: 'lane', header: 'Lane', cell: (s) => `${s.pickupCity.name} → ${s.dropCity.name}` },
  { key: 'kg', header: 'Weight', cell: (s) => `${num(s.weightKg)} kg` },
  { key: 'freight', header: 'Freight', cell: (s) => moneyCompact(s.freightPaisa) },
  {
    key: 'status',
    header: 'Status',
    cell: (s) => (
      <span className="flex items-center gap-1.5">
        <ShipmentStatusPill status={s.status} />
        {s.otpLocked && <LockedTag until={s.otpLockedUntil} />}
      </span>
    ),
  },
]

// --------------------------------------------------------------------- user

export function UserDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const q = useAdminUser(id)
  const setStatus = useSetUserStatus(id)
  const [open, setOpen] = useState(false)

  if (!q.data) return <Loading error={q.error} retry={() => void q.refetch()} />
  const u = q.data
  const isAdmin = u.role === 'ADMIN'
  const trips = Object.values(u.stats.tripsByStatus).reduce((a, b) => a + (b ?? 0), 0)
  const ships = Object.values(u.stats.shipmentsByStatus).reduce((a, b) => a + (b ?? 0), 0)

  return (
    <>
      <BackLink to="/admin/users" label="All users" />
      <header className="adm-card mb-5 flex flex-wrap items-center gap-5 p-6">
        <Avatar name={u.fullName} size="lg" />
        <div className="min-w-0 flex-1 basis-44">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="adm-title text-2xl text-ink">{u.fullName}</h1>
            <RoleBadge role={u.role} />
            <ActiveBadge active={u.isActive} />
            {u.verified && <VerifiedBadge />}
          </div>
          <p className="mt-1 text-muted">
            {u.businessName ?? 'No business name'} · member since {onDay(u.createdAt)}
          </p>
        </div>
        {!isAdmin &&
          (u.isActive ? (
            <Button
              variant="danger"
              icon={<UserX className="size-4" />}
              onClick={() => setOpen(true)}
            >
              Suspend account
            </Button>
          ) : (
            <Button icon={<ShieldCheck className="size-4" />} onClick={() => setOpen(true)}>
              Reactivate
            </Button>
          ))}
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Contact" className="lg:col-span-2">
          <Facts
            items={[
              [
                'Mobile',
                <span key="m" className="adm-mono">
                  {phoneLocal(u.phone)}
                </span>,
              ],
              ['Email', u.email],
              ['Business', u.businessName],
              ['Home city', u.homeCity?.name],
            ]}
          />
        </Card>
        <Card
          title={u.role === 'CARRIER' ? 'Earnings' : u.role === 'SHIPPER' ? 'Spending' : 'Account'}
        >
          {u.role === 'CARRIER' ? (
            <>
              <p className="adm-num text-3xl text-ink">{moneyCompact(u.stats.earnedPaisa)}</p>
              <p className="mt-1 text-xs text-muted">
                paid out on delivered shipments · {trips} trips posted
              </p>
            </>
          ) : u.role === 'SHIPPER' ? (
            <>
              <p className="adm-num text-3xl text-ink">{moneyCompact(u.stats.spentPaisa)}</p>
              <p className="mt-1 text-xs text-muted">
                freight on delivered shipments · {ships} shipments
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              Admin accounts are created with the seed script and cannot be suspended here.
            </p>
          )}
        </Card>
      </div>

      {u.recentTrips.length > 0 && (
        <Card title="Recent trips" className="mt-5" bodyClassName="p-0 pt-3">
          <DataTable
            columns={tripColumns}
            rows={u.recentTrips}
            empty=""
            onRowClick={(t) => navigate(`/admin/trips/${t.id}`)}
          />
        </Card>
      )}
      {u.recentShipments.length > 0 && (
        <Card title="Recent shipments" className="mt-5" bodyClassName="p-0 pt-3">
          <DataTable
            columns={shipmentColumns}
            rows={u.recentShipments}
            empty=""
            onRowClick={(s) => navigate(`/admin/shipments/${s.id}`)}
          />
        </Card>
      )}
      <div className="mt-5">
        <ActionsHistory actions={u.actions} />
      </div>

      <ReasonDialog
        open={open}
        onClose={() => setOpen(false)}
        title={u.isActive ? `Suspend ${u.fullName}?` : `Reactivate ${u.fullName}?`}
        body={
          u.isActive ? (
            <>
              They are signed out at once and cannot log in until reactivated. Their trips and
              shipments stay as they are: cancel those separately if needed.
            </>
          ) : (
            <>They can log in again and use WapsiLoad as before.</>
          )
        }
        confirmLabel={u.isActive ? 'Suspend' : 'Reactivate'}
        tone={u.isActive ? 'danger' : 'primary'}
        pending={setStatus.isPending}
        error={setStatus.error}
        onConfirm={(reason) =>
          setStatus.mutate(
            { isActive: !u.isActive, reason },
            {
              onSuccess: () => {
                setOpen(false)
                toast.success(u.isActive ? 'Account suspended' : 'Account reactivated')
              },
            },
          )
        }
      />
    </>
  )
}

// --------------------------------------------------------------------- trip

export function TripDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const q = useAdminTrip(id)
  const cancel = useAdminCancelTrip(id)
  const [open, setOpen] = useState(false)

  if (!q.data) return <Loading error={q.error} retry={() => void q.refetch()} />
  const t = q.data
  const cancellable = t.status === 'OPEN' || t.status === 'IN_PROGRESS'
  const moved = t.shipments.some((s) => ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s.status))

  return (
    <>
      <BackLink to="/admin/trips" label="All trips" />
      <header className="adm-card mb-5 flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="adm-eyebrow text-lacquer">
            {truckTypeLabel[t.truckType]} · {t.truckRegNo}
          </p>
          <h1 className="adm-title mt-2 text-2xl text-ink">
            {t.route.map((c) => c.name).join(' → ')}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <TripStatusPill status={t.status} />
            <span>Departs {shortDay(t.departureDate)}</span>
          </div>
        </div>
        {cancellable && (
          <Button
            variant="danger"
            icon={<Ban className="size-4" />}
            onClick={() => setOpen(true)}
            disabled={moved}
            title={moved ? 'Goods are already on this truck' : undefined}
          >
            Cancel trip
          </Button>
        )}
      </header>
      {t.cancelReason && (
        <p className="mb-5 rounded-2xl border border-chili/20 bg-chili-50 px-4 py-3 text-sm text-chili">
          Cancelled: {t.cancelReason}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Carrier">
          <Person
            name={t.carrier.businessName ?? t.carrier.fullName}
            sub={`${t.carrier.fullName} · ${phoneLocal(t.carrier.phone)}`}
            to={`/admin/users/${t.carrier.id}`}
          />
          {!t.carrier.isActive && (
            <p className="mt-3">
              <ActiveBadge active={false} />
            </p>
          )}
          <div className="mt-5">
            <Facts
              items={[
                ['Driver', t.driverName],
                ['Driver mobile', t.driverPhone ? phoneLocal(t.driverPhone) : null],
              ]}
            />
          </div>
        </Card>
        <Card title="Load and price" className="lg:col-span-2">
          <MiniLoad booked={t.bookedKg} capacity={t.capacityKg} />
          <div className="mt-5">
            <Facts
              items={[
                ['Rate', formatRatePerKg(t.ratePerKgPaisa)],
                ['Shipments', String(t.shipmentsCount)],
                ['Posted', when(t.createdAt)],
                ['Started', t.startedAt ? when(t.startedAt) : null],
                ['Completed', t.completedAt ? when(t.completedAt) : null],
                ['Cancelled', t.cancelledAt ? when(t.cancelledAt) : null],
              ]}
            />
          </div>
        </Card>
      </div>

      <Card title="Shipments on this trip" className="mt-5" bodyClassName="p-0 pt-3">
        <DataTable
          columns={shipmentColumns}
          rows={t.shipments}
          empty="No booking requests yet."
          onRowClick={(s) => navigate(`/admin/shipments/${s.id}`)}
        />
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Check-ins" subtitle="Where the carrier reported the truck">
          {t.checkIns.length === 0 ? (
            <p className="text-sm text-muted">No check-ins.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {t.checkIns.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 text-sm">
                  <span>
                    <span className="font-semibold text-ink">{c.city.name}</span>
                    {c.note && <span className="block text-muted">{c.note}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{when(c.createdAt)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <ActionsHistory actions={t.actions} />
      </div>

      <ReasonDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Cancel this trip?"
        body={
          <>
            Pending requests expire and accepted shipments are cancelled, so their shippers can book
            another truck. This cannot be undone.
          </>
        }
        confirmLabel="Cancel trip"
        pending={cancel.isPending}
        error={cancel.error}
        onConfirm={(reason) =>
          cancel.mutate(
            { reason },
            {
              onSuccess: () => {
                setOpen(false)
                toast.success('Trip cancelled')
              },
            },
          )
        }
      />
    </>
  )
}

// ----------------------------------------------------------------- shipment

function Money({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 py-2 ${strong ? 'border-t border-ink/10 pt-3' : ''}`}
    >
      <span className={strong ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
      <span className={`figures ${strong ? 'text-lg text-ink' : 'text-ink'}`}>{value}</span>
    </div>
  )
}

export function ShipmentDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const q = useAdminShipment(id)
  const cancel = useAdminCancelShipment(id)
  const reset = useAdminResetOtp(id)
  const [dialog, setDialog] = useState<'cancel' | 'reset' | null>(null)

  if (!q.data) return <Loading error={q.error} retry={() => void q.refetch()} />
  const s = q.data
  const canCancel = s.status === 'REQUESTED' || s.status === 'ACCEPTED'
  const canReset = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'].includes(s.status)
  const savings = s.fullTruckEstimatePaisa - s.freightPaisa

  return (
    <>
      <BackLink to="/admin/shipments" label="All shipments" />
      <header className="adm-card mb-5 flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="adm-eyebrow text-lacquer">{goodsCategoryLabel[s.goodsCategory]}</p>
          <h1 className="adm-title adm-mono mt-2 text-2xl text-ink">{s.referenceCode}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <ShipmentStatusPill status={s.status} />
            {s.otpLocked && <LockedTag until={s.otpLockedUntil} />}
            <span>
              {s.pickupCity.name} → {s.dropCity.name} · {num(s.weightKg)} kg
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.trackingToken && (
            <a
              href={`/track/${s.trackingToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-dust bg-sheet px-4 font-semibold text-ink hover:border-ink/40"
            >
              Tracking page <ExternalLink className="size-4" />
            </a>
          )}
          {canReset && (
            <Button
              variant={s.otpLocked ? 'cargo' : 'secondary'}
              icon={<KeyRound className="size-4" />}
              onClick={() => setDialog('reset')}
            >
              Reset delivery code
            </Button>
          )}
          {canCancel && (
            <Button
              variant="danger"
              icon={<Ban className="size-4" />}
              onClick={() => setDialog('cancel')}
            >
              Cancel shipment
            </Button>
          )}
        </div>
      </header>
      {s.statusReason && (
        <p className="mb-5 rounded-2xl border border-ink/10 bg-sheet px-4 py-3 text-sm text-ink/80">
          Reason on record: {s.statusReason}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="People">
          <div className="flex flex-col gap-4">
            <div>
              <p className="adm-eyebrow mb-2 text-[10px] text-muted">Shipper</p>
              <Person
                name={s.shipper.businessName ?? s.shipper.fullName}
                sub={
                  s.bookedByCarrier
                    ? `Carrier's customer · ${phoneLocal(s.shipper.phone)}`
                    : phoneLocal(s.shipper.phone)
                }
                to={s.shipper.id ? `/admin/users/${s.shipper.id}` : undefined}
              />
            </div>
            <div>
              <p className="adm-eyebrow mb-2 text-[10px] text-muted">Carrier</p>
              <Person
                name={s.carrier.businessName ?? s.carrier.fullName}
                sub={`${phoneLocal(s.carrier.phone)} · ${s.truckRegNo}`}
                to={`/admin/users/${s.carrier.id}`}
              />
            </div>
            <div>
              <p className="adm-eyebrow mb-2 text-[10px] text-muted">Receiver</p>
              <Person name={s.receiverName} sub={phoneLocal(s.receiverPhone)} />
            </div>
          </div>
        </Card>
        <Card title="Goods and route">
          <Facts
            items={[
              ['Goods', s.goodsDescription],
              ['Distance', `${num(s.distanceKm)} km`],
              ['Pickup', `${s.pickupAddress}, ${s.pickupCity.name}`],
              ['Drop', `${s.dropAddress}, ${s.dropCity.name}`],
              [
                'Trip',
                <Link
                  key="t"
                  to={`/admin/trips/${s.tripId}`}
                  className="font-semibold text-lacquer hover:underline"
                >
                  Departs {shortDay(s.departureDate)}
                </Link>,
              ],
              ['Notes', s.notes],
            ]}
          />
        </Card>
        <Card title="Money">
          <Money
            label={`Freight (${formatRatePerKg(s.ratePerKgPaisa)})`}
            value={moneyCompact(s.freightPaisa)}
          />
          <Money
            label={`Commission (${s.commissionBps / 100}%)`}
            value={moneyCompact(s.commissionPaisa)}
          />
          <Money label="Carrier payout" value={moneyCompact(s.carrierPayoutPaisa)} />
          <Money
            label="Shipper saved vs full truck"
            value={moneyCompact(Math.max(0, savings))}
            strong
          />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Status history">
          <ol className="relative flex flex-col gap-4 border-l border-ink/10 pl-5">
            {s.events.map((e, i) => (
              <li key={i} className="relative">
                <span
                  className={`absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-sheet ${e.actor?.role === 'ADMIN' ? 'bg-marigold' : 'bg-cobalt'}`}
                />
                <p className="text-sm font-semibold text-ink">
                  {e.fromStatus ? `${shipmentStatusLabel[e.fromStatus]} → ` : ''}
                  {shipmentStatusLabel[e.toStatus]}
                </p>
                <p className="text-xs text-muted">
                  {when(e.createdAt)} ·{' '}
                  {e.actor ? `${e.actor.fullName} (${e.actor.role.toLowerCase()})` : 'system'}
                </p>
                {e.note && <p className="mt-0.5 text-sm text-ink/80">{e.note}</p>}
              </li>
            ))}
          </ol>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="Delivery proof">
            {s.proof ? (
              <figure>
                <img
                  src={adminProofUrl(s.id)}
                  alt={`Delivery photo for ${s.referenceCode}`}
                  className="max-h-80 w-full rounded-xl border border-ink/10 bg-limewash object-contain"
                />
                <figcaption className="mt-2 text-xs text-muted">
                  Uploaded {when(s.proof.uploadedAt)} · {Math.round(s.proof.sizeBytes / 1024)} KB ·
                  code check{' '}
                  {s.otpFailedAttempts
                    ? `${s.otpFailedAttempts} wrong attempt(s) before success`
                    : 'first try'}
                </figcaption>
              </figure>
            ) : (
              <p className="text-sm text-muted">
                {s.status === 'DELIVERED' ? 'No photo stored.' : 'Appears here after delivery.'}
                {canReset && ` Wrong code attempts so far: ${s.otpFailedAttempts} of 5.`}
              </p>
            )}
          </Card>
          <ActionsHistory actions={s.actions} />
        </div>
      </div>

      <ReasonDialog
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        title={`Cancel ${s.referenceCode}?`}
        body={
          <>
            The shipment is closed for both sides
            {s.status === 'ACCEPTED' ? ' and its space on the truck is released' : ''}. The reason
            is shown to the shipper and carrier.
          </>
        }
        confirmLabel="Cancel shipment"
        pending={cancel.isPending}
        error={cancel.error}
        onConfirm={(reason) =>
          cancel.mutate(
            { reason },
            {
              onSuccess: () => {
                setDialog(null)
                toast.success('Shipment cancelled')
              },
            },
          )
        }
      />
      <ReasonDialog
        open={dialog === 'reset'}
        onClose={() => setDialog(null)}
        title="Issue a new delivery code?"
        body={
          <>
            The old code stops working and the wrong-attempt counter goes back to 0. The shipper
            sees the new code in their app and passes it to the receiver. You will not see the code.
          </>
        }
        confirmLabel="Issue new code"
        tone="primary"
        pending={reset.isPending}
        error={reset.error}
        onConfirm={(reason) =>
          reset.mutate(
            { reason },
            {
              onSuccess: () => {
                setDialog(null)
                toast.success('New delivery code issued to the shipper')
              },
            },
          )
        }
      />
    </>
  )
}
