import { useState } from 'react'
import { Boxes } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui/States'
import { ShipmentRow } from '@/components/domain/Rows'
import { ACTIVE_SHIPMENT, CLOSED_SHIPMENT } from '@/lib/labels'
import type { ShipmentStatus } from '@/types/api'
import { useMyShipments } from './api'

const TABS: { key: string; label: string; statuses: ShipmentStatus[] }[] = [
  { key: 'active', label: 'Active', statuses: ACTIVE_SHIPMENT },
  { key: 'delivered', label: 'Delivered', statuses: ['DELIVERED'] },
  { key: 'closed', label: 'Closed', statuses: CLOSED_SHIPMENT },
]

export function MyShipmentsPage() {
  const [tab, setTab] = useState('active')
  const shipments = useMyShipments()
  const statuses = TABS.find((t) => t.key === tab)!.statuses
  const list = shipments.data?.filter((s) => statuses.includes(s.status)) ?? []

  return (
    <>
      <PageHeader
        title="Your shipments"
        action={
          <ButtonLink to="/app/search" className="hidden sm:inline-flex">
            Find space
          </ButtonLink>
        }
      />
      <div
        role="tablist"
        aria-label="Shipment status"
        className="mb-5 flex gap-1 rounded-[var(--radius-control)] bg-ink/5 p-1 sm:inline-flex"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-10 flex-1 rounded-[5px] px-4 text-sm font-semibold ${tab === t.key ? 'bg-sheet text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {shipments.isPending ? (
        <ListSkeleton />
      ) : shipments.isError ? (
        <ErrorState error={shipments.error} onRetry={() => void shipments.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Boxes className="size-7" />}
          title={tab === 'active' ? 'No active shipments' : 'Nothing here yet'}
          body={
            tab === 'active'
              ? 'Find a truck going your way and request space for your goods.'
              : 'Shipments move here when they are delivered or closed.'
          }
          action={
            tab === 'active' ? <ButtonLink to="/app/search">Find space</ButtonLink> : undefined
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((s) => (
            <ShipmentRow key={s.id} shipment={s} to={`/app/shipments/${s.id}`} />
          ))}
        </ul>
      )}
    </>
  )
}
