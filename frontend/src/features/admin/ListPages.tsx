import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { ShipmentStatusPill, TripStatusPill } from '@/components/domain/StatusPill'
import { ErrorState } from '@/components/ui/States'
import { formatClock } from '@/lib/format'
import {
  goodsCategoryLabel,
  shipmentStatusLabel,
  tripStatusLabel,
  truckTypeShort,
} from '@/lib/labels'
import type { ShipmentStatus, TripStatus } from '@/types/api'
import { useAdminAudit, useAdminShipments, useAdminTrips, useAdminUsers } from './api'
import { moneyCompact, num, onDay, phoneLocal, shortDay, when } from './format'
import { useUrlFilters } from './hooks'
import { ACTION_LABEL, ACTION_TONE, targetLink } from './labels'
import type { AdminAction, AdminShipment, AdminTrip, AdminUser } from './types'
import {
  ActiveBadge,
  AdminHeader,
  type Column,
  DataTable,
  FilterSelect,
  Pagination,
  Person,
  RoleBadge,
  SearchBox,
  Segmented,
} from './ui'

const PAGE_SIZE = 20

function ListFrame({ toolbar, children }: { toolbar: ReactNode; children: ReactNode }) {
  return (
    <section className="adm-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] p-4">
        {toolbar}
      </div>
      {children}
    </section>
  )
}

/** Shared list plumbing: URL filters → query → table + pagination. */
function useListPage<K extends string>(keys: readonly K[]) {
  const f = useUrlFilters(keys)
  const query = { ...f.values, page: f.page, pageSize: PAGE_SIZE }
  return { f, query }
}

// ------------------------------------------------------------------- users

export function UsersPage() {
  const navigate = useNavigate()
  const { f, query } = useListPage(['q', 'role', 'status'] as const)
  const list = useAdminUsers(query)

  const columns: Column<AdminUser>[] = [
    {
      key: 'name',
      header: 'Account',
      cell: (u) => <Person name={u.fullName} sub={u.businessName ?? u.email} />,
    },
    { key: 'role', header: 'Role', cell: (u) => <RoleBadge role={u.role} /> },
    {
      key: 'phone',
      header: 'Mobile',
      cell: (u) => <span className="adm-mono">{phoneLocal(u.phone)}</span>,
    },
    {
      key: 'city',
      header: 'Home city',
      cell: (u) => u.homeCity?.name ?? <span className="text-muted">—</span>,
    },
    {
      key: 'activity',
      header: 'Activity',
      cell: (u) =>
        u.role === 'CARRIER' ? (
          <span className="figures">{u.tripsCount} trips</span>
        ) : u.role === 'SHIPPER' ? (
          <span className="figures">{u.shipmentsCount} shipments</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: 'joined',
      header: 'Joined',
      cell: (u) => <span className="text-muted">{onDay(u.createdAt)}</span>,
    },
    { key: 'status', header: 'Status', cell: (u) => <ActiveBadge active={u.isActive} /> },
  ]

  return (
    <>
      <AdminHeader
        eyebrow="Marketplace"
        title="Users"
        subtitle="Every shipper, carrier and admin account. Open one to see its history or suspend it."
      />
      <ListFrame
        toolbar={
          <>
            <SearchBox
              value={f.values.q}
              onChange={(q) => f.set({ q })}
              placeholder="Search name, business, email or mobile"
            />
            <Segmented
              label="Role"
              value={f.values.role}
              onChange={(role) => f.set({ role })}
              options={[
                { value: '', label: 'All' },
                { value: 'SHIPPER', label: 'Shippers' },
                { value: 'CARRIER', label: 'Carriers' },
                { value: 'ADMIN', label: 'Admins' },
              ]}
            />
            <FilterSelect
              label="Status"
              value={f.values.status}
              onChange={(status) => f.set({ status })}
              options={[
                { value: '', label: 'Any status' },
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
              ]}
            />
          </>
        }
      >
        {list.isError ? (
          <div className="p-5">
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data?.items ?? []}
              loading={list.isFetching}
              empty="No accounts match these filters."
              onRowClick={(u) => navigate(`/admin/users/${u.id}`)}
            />
            <Pagination
              page={f.page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              onPage={(page) => f.set({ page })}
            />
          </>
        )}
      </ListFrame>
    </>
  )
}

// ------------------------------------------------------------------- trips

export function RouteText({ route }: { route: { id: number; name: string }[] }) {
  const via = route.length - 2
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-semibold text-ink">
        {route[0]?.name} → {route[route.length - 1]?.name}
      </span>
      {via > 0 && (
        <span className="truncate text-xs text-muted">
          via{' '}
          {route
            .slice(1, -1)
            .map((c) => c.name)
            .join(', ')}
        </span>
      )}
    </span>
  )
}

export function MiniLoad({ booked, capacity }: { booked: number; capacity: number }) {
  const pct = capacity ? Math.min(100, Math.round((booked / capacity) * 100)) : 0
  return (
    <span className="flex min-w-28 flex-col gap-1">
      <span className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
        <span className="block h-full rounded-full bg-marigold" style={{ width: `${pct}%` }} />
      </span>
      <span className="figures text-xs text-muted">
        {num(booked)} / {num(capacity)} kg · {pct}%
      </span>
    </span>
  )
}

export function TripsPage() {
  const navigate = useNavigate()
  const { f, query } = useListPage(['q', 'status'] as const)
  const list = useAdminTrips(query)

  const columns: Column<AdminTrip>[] = [
    { key: 'route', header: 'Route', cell: (t) => <RouteText route={t.route} /> },
    {
      key: 'carrier',
      header: 'Carrier',
      cell: (t) => (
        <Person
          name={t.carrier.businessName ?? t.carrier.fullName}
          sub={phoneLocal(t.carrier.phone)}
          to={`/admin/users/${t.carrier.id}`}
        />
      ),
    },
    {
      key: 'truck',
      header: 'Truck',
      cell: (t) => (
        <span className="flex flex-col">
          <span className="adm-mono font-bold text-ink">{t.truckRegNo}</span>
          <span className="text-xs text-muted">{truckTypeShort[t.truckType]}</span>
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Departs',
      cell: (t) => <span className="figures">{shortDay(t.departureDate)}</span>,
    },
    {
      key: 'load',
      header: 'Load',
      cell: (t) => <MiniLoad booked={t.bookedKg} capacity={t.capacityKg} />,
    },
    {
      key: 'shipments',
      header: 'Shipments',
      cell: (t) => <span className="figures">{t.shipmentsCount}</span>,
      className: 'text-right',
    },
    { key: 'status', header: 'Status', cell: (t) => <TripStatusPill status={t.status} /> },
  ]

  return (
    <>
      <AdminHeader
        eyebrow="Marketplace"
        title="Trips"
        subtitle="Return trips posted by carriers. Cancel a trip that should not run; its bookings are released."
      />
      <ListFrame
        toolbar={
          <>
            <SearchBox
              value={f.values.q}
              onChange={(q) => f.set({ q })}
              placeholder="Search plate, carrier or city"
            />
            <FilterSelect
              label="Status"
              value={f.values.status}
              onChange={(status) => f.set({ status })}
              options={[
                { value: '', label: 'Any status' },
                ...(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as TripStatus[]).map((s) => ({
                  value: s,
                  label: tripStatusLabel[s],
                })),
              ]}
            />
          </>
        }
      >
        {list.isError ? (
          <div className="p-5">
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data?.items ?? []}
              loading={list.isFetching}
              empty="No trips match these filters."
              onRowClick={(t) => navigate(`/admin/trips/${t.id}`)}
            />
            <Pagination
              page={f.page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              onPage={(page) => f.set({ page })}
            />
          </>
        )}
      </ListFrame>
    </>
  )
}

// --------------------------------------------------------------- shipments

export function LockedTag({ until }: { until?: string | null }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-marigold px-2 py-0.5 text-xs font-bold text-ink">
      <KeyRound className="size-3" aria-hidden="true" />
      {until ? `Code locked until ${formatClock(until)}` : 'Code locked'}
    </span>
  )
}

export function ShipmentsPage() {
  const navigate = useNavigate()
  const { f, query } = useListPage(['q', 'status', 'otpLocked'] as const)
  const list = useAdminShipments(query)

  const columns: Column<AdminShipment>[] = [
    {
      key: 'ref',
      header: 'Reference',
      cell: (s) => (
        <span className="flex flex-col">
          <span className="adm-mono font-bold text-ink">{s.referenceCode}</span>
          <span className="text-xs text-muted">{goodsCategoryLabel[s.goodsCategory]}</span>
        </span>
      ),
    },
    {
      key: 'lane',
      header: 'Lane',
      cell: (s) => (
        <span className="font-semibold text-ink">
          {s.pickupCity.name} → {s.dropCity.name}
        </span>
      ),
    },
    {
      key: 'shipper',
      header: 'Shipper',
      cell: (s) => (
        <Person
          name={s.shipper.businessName ?? s.shipper.fullName}
          sub={
            s.bookedByCarrier
              ? `Carrier's customer · ${phoneLocal(s.shipper.phone)}`
              : phoneLocal(s.shipper.phone)
          }
          to={s.shipper.id ? `/admin/users/${s.shipper.id}` : undefined}
        />
      ),
    },
    {
      key: 'carrier',
      header: 'Carrier',
      cell: (s) => (
        <span className="flex flex-col">
          <span className="truncate text-ink">{s.carrier.businessName ?? s.carrier.fullName}</span>
          <span className="adm-mono text-muted">{s.truckRegNo}</span>
        </span>
      ),
    },
    {
      key: 'kg',
      header: 'Weight',
      cell: (s) => <span className="figures">{num(s.weightKg)} kg</span>,
      className: 'text-right',
    },
    {
      key: 'freight',
      header: 'Freight',
      cell: (s) => <span className="figures">{moneyCompact(s.freightPaisa)}</span>,
      className: 'text-right',
    },
    {
      key: 'status',
      header: 'Status',
      cell: (s) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <ShipmentStatusPill status={s.status} />
          {s.otpLocked && <LockedTag until={s.otpLockedUntil} />}
        </span>
      ),
    },
    {
      key: 'created',
      header: 'Requested',
      cell: (s) => <span className="text-muted">{when(s.createdAt)}</span>,
    },
  ]

  return (
    <>
      <AdminHeader
        eyebrow="Marketplace"
        title="Shipments"
        subtitle="Every booking on the platform. Cancel a request, or reset a delivery code that got locked."
      />
      <ListFrame
        toolbar={
          <>
            <SearchBox
              value={f.values.q}
              onChange={(q) => f.set({ q })}
              placeholder="Search reference, shipper, receiver, plate or mobile"
            />
            <FilterSelect
              label="Status"
              value={f.values.status}
              onChange={(status) => f.set({ status })}
              options={[
                { value: '', label: 'Any status' },
                ...(Object.keys(shipmentStatusLabel) as ShipmentStatus[]).map((s) => ({
                  value: s,
                  label: shipmentStatusLabel[s],
                })),
              ]}
            />
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-ink/10 bg-sheet px-4 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                className="size-4 accent-[#1f3fbf]"
                checked={f.values.otpLocked === 'true'}
                onChange={(e) => f.set({ otpLocked: e.target.checked ? 'true' : null })}
              />
              Code locked only
            </label>
          </>
        }
      >
        {list.isError ? (
          <div className="p-5">
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data?.items ?? []}
              loading={list.isFetching}
              empty="No shipments match these filters."
              onRowClick={(s) => navigate(`/admin/shipments/${s.id}`)}
            />
            <Pagination
              page={f.page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              onPage={(page) => f.set({ page })}
            />
          </>
        )}
      </ListFrame>
    </>
  )
}

// ------------------------------------------------------------------- audit

export function ActionTag({ action }: { action: AdminAction['action'] }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${ACTION_TONE[action]}`}
    >
      {ACTION_LABEL[action]}
    </span>
  )
}

export function AuditPage() {
  const { f, query } = useListPage(['targetType'] as const)
  const list = useAdminAudit(query)

  const columns: Column<AdminAction>[] = [
    {
      key: 'when',
      header: 'When',
      cell: (a) => (
        <span className="figures whitespace-nowrap text-muted">{when(a.createdAt)}</span>
      ),
    },
    { key: 'action', header: 'Action', cell: (a) => <ActionTag action={a.action} /> },
    {
      key: 'target',
      header: 'On',
      cell: (a) => (
        <Link to={targetLink(a)} className="font-semibold text-lacquer hover:underline">
          {a.targetLabel ?? `${a.targetType.toLowerCase()} ${a.targetId.slice(0, 8)}`}
        </Link>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      cell: (a) => <span className="line-clamp-2 max-w-md text-ink/80">{a.reason ?? '—'}</span>,
    },
    {
      key: 'admin',
      header: 'By',
      cell: (a) =>
        a.admin ? (
          <Person name={a.admin.fullName} />
        ) : (
          <span className="text-muted">Deleted admin</span>
        ),
    },
  ]

  return (
    <>
      <AdminHeader
        eyebrow="Governance"
        title="Audit log"
        subtitle="An append-only record of every change made from this panel: who, what, when and why."
      />
      <ListFrame
        toolbar={
          <Segmented
            label="Target"
            value={f.values.targetType}
            onChange={(targetType) => f.set({ targetType })}
            options={[
              { value: '', label: 'Everything' },
              { value: 'USER', label: 'Users' },
              { value: 'TRIP', label: 'Trips' },
              { value: 'SHIPMENT', label: 'Shipments' },
            ]}
          />
        }
      >
        {list.isError ? (
          <div className="p-5">
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data?.items ?? []}
              loading={list.isFetching}
              empty="No admin actions recorded yet."
            />
            <Pagination
              page={f.page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              onPage={(page) => f.set({ page })}
            />
          </>
        )}
      </ListFrame>
    </>
  )
}
