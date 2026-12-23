import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ContactLinks } from '@/components/domain/ContactLinks'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, FormError, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ticketCategoryLabel } from '@/lib/labels'
import { useAdminTickets, useResolveTicket } from './api'
import { ago, when } from './format'
import { useUrlFilters } from './hooks'
import type { AdminTicket } from './types'
import {
  AdminHeader,
  type Column,
  DataTable,
  Pagination,
  Person,
  QueuePill,
  RoleBadge,
  SearchBox,
  Segmented,
} from './ui'

const PAGE_SIZE = 20

const Status = ({ t }: { t: AdminTicket }) =>
  t.status === 'OPEN' ? (
    <QueuePill tone="wait" label="To answer" />
  ) : (
    <QueuePill tone="done" label="Answered" />
  )

function TicketDialog({ t, onClose }: { t: AdminTicket; onClose: () => void }) {
  const resolve = useResolveTicket()
  const toast = useToast()
  const [reply, setReply] = useState('')
  return (
    <Dialog open onClose={onClose} title={ticketCategoryLabel[t.category]}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Person
            name={t.user.fullName}
            sub={t.user.businessName}
            to={`/admin/users/${t.user.id}`}
          />
          <RoleBadge role={t.user.role} />
        </div>
        <p className="text-sm text-muted">
          Sent {when(t.createdAt)}
          {t.shipment && (
            <>
              , about{' '}
              <Link
                to={`/admin/shipments/${t.shipment.id}`}
                className="adm-mono font-semibold text-lacquer underline underline-offset-4"
              >
                {t.shipment.referenceCode}
              </Link>
            </>
          )}
        </p>
        <p className="rounded-xl bg-limewash px-4 py-3 break-words whitespace-pre-line">
          {t.message}
        </p>
        <ContactLinks
          phone={t.user.phone}
          message={`Salam ${t.user.fullName}, WapsiLoad support here about your report.`}
        />
        {t.status === 'OPEN' ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              resolve.mutate(
                { id: t.id, reply: reply.trim() },
                {
                  onSuccess: () => {
                    toast.success('Reply sent')
                    onClose()
                  },
                },
              )
            }}
          >
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Your reply</span>
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={4}
                maxLength={1000}
                className="rounded-[var(--radius-control)] border border-dust bg-sheet px-3 py-2.5 focus:border-lacquer focus:outline-none"
                placeholder="What you found out and what happens next"
              />
              <span className="text-xs text-muted">
                They get it as an alert, and the report closes. They can open a new one.
              </span>
            </label>
            {resolve.isError && <FormError>{errorMessage(resolve.error)}</FormError>}
            <Button
              type="submit"
              className="self-end"
              disabled={reply.trim().length < 3}
              loading={resolve.isPending}
            >
              Send reply and close
            </Button>
          </form>
        ) : (
          <div className="rounded-xl bg-lacquer-50 px-4 py-3">
            <p className="text-sm font-semibold text-lacquer">
              {t.answeredBy?.fullName ?? 'Support'} replied
              {t.answeredAt && `, ${when(t.answeredAt)}`}
            </p>
            <p className="mt-0.5 break-words whitespace-pre-line">{t.reply}</p>
          </div>
        )}
      </div>
    </Dialog>
  )
}

const columns: Column<AdminTicket>[] = [
  {
    key: 'user',
    header: 'From',
    cell: (t) => <Person name={t.user.fullName} sub={t.user.businessName} />,
  },
  {
    key: 'about',
    header: 'About',
    cell: (t) => (
      <span className="block max-w-md">
        <span className="font-semibold">{ticketCategoryLabel[t.category]}</span>
        <span className="line-clamp-1 text-muted">{t.message}</span>
      </span>
    ),
  },
  {
    key: 'shipment',
    header: 'Shipment',
    cell: (t) => <span className="adm-mono">{t.shipment?.referenceCode ?? '—'}</span>,
  },
  {
    key: 'sent',
    header: 'Sent',
    cell: (t) => <span className="figures whitespace-nowrap text-muted">{ago(t.createdAt)}</span>,
  },
  { key: 'status', header: 'Status', cell: (t) => <Status t={t} /> },
]

export function TicketsPage() {
  const f = useUrlFilters(['q', 'status'] as const)
  const status = f.values.status || 'OPEN'
  const [open, setOpen] = useState<AdminTicket | null>(null)
  const list = useAdminTickets({
    q: f.values.q || undefined,
    status: status === 'ALL' ? undefined : status,
    page: f.page,
    pageSize: PAGE_SIZE,
  })
  const waiting = list.data?.openCount
  return (
    <>
      <AdminHeader
        eyebrow="Support"
        title="Problem reports"
        subtitle="What shippers and carriers wrote to support. Oldest first."
      />
      <section className="adm-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] p-4">
          <Segmented
            label="Status"
            value={status}
            onChange={(s) => f.set({ status: s === 'OPEN' ? null : s })}
            options={[
              { value: 'OPEN', label: waiting ? `To answer (${waiting})` : 'To answer' },
              { value: 'RESOLVED', label: 'Answered' },
              { value: 'ALL', label: 'All' },
            ]}
          />
          <SearchBox
            value={f.values.q}
            onChange={(q) => f.set({ q })}
            placeholder="Search name, mobile, reference or text"
          />
        </div>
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
              empty={status === 'OPEN' ? 'Nothing to answer.' : 'Nothing here yet.'}
              onRowClick={setOpen}
            />
            <Pagination
              page={f.page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              onPage={(page) => f.set({ page })}
            />
          </>
        )}
      </section>
      {open && <TicketDialog key={open.id} t={open} onClose={() => setOpen(null)} />}
    </>
  )
}
