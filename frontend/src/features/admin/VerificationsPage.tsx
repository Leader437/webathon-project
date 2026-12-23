import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, FormError, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { paperUrl, useAdminVerifications, useReviewVerification } from './api'
import { ago, phoneLocal, when } from './format'
import { useUrlFilters } from './hooks'
import type { AdminVerification } from './types'
import {
  AdminHeader,
  type Column,
  DataTable,
  Pagination,
  Person,
  QueuePill,
  SearchBox,
  Segmented,
} from './ui'

const PAGE_SIZE = 20

const STATUS = {
  PENDING: { tone: 'wait', label: 'To check' },
  APPROVED: { tone: 'done', label: 'Verified' },
  REJECTED: { tone: 'bad', label: 'Not accepted' },
} as const

function PapersDialog({ v, onClose }: { v: AdminVerification; onClose: () => void }) {
  const review = useReviewVerification()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const act = (verdict: 'approve' | 'reject') =>
    review.mutate(
      { id: v.id, verdict, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(verdict === 'approve' ? 'Carrier verified' : 'Papers rejected and deleted')
          onClose()
        },
      },
    )
  return (
    <Dialog open onClose={onClose} title={`Papers from ${v.carrier.fullName}`}>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {[
            ['Name on the account', v.carrier.fullName],
            ['Mobile', phoneLocal(v.carrier.phone)],
            ['Business', v.carrier.businessName ?? 'Not set'],
            ['Sent', when(v.createdAt)],
          ].map(([k, val]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{val}</dd>
            </div>
          ))}
        </dl>
        {v.hasPapers ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(['cnic', 'vehicle'] as const).map((kind) => (
              <a key={kind} href={paperUrl(v.id, kind)} target="_blank" rel="noreferrer">
                <span className="mb-1 block text-sm font-semibold">
                  {kind === 'cnic' ? 'CNIC' : 'Vehicle registration'}
                </span>
                <img
                  src={paperUrl(v.id, kind)}
                  alt={
                    kind === 'cnic'
                      ? 'CNIC photo, open full size'
                      : 'Vehicle papers, open full size'
                  }
                  className="aspect-[8/5] w-full rounded-xl border border-ink/10 bg-limewash object-contain"
                />
              </a>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-limewash px-3 py-2 text-sm">
            The photos were deleted when these papers were rejected.
          </p>
        )}
        {v.status === 'PENDING' ? (
          <>
            <p className="text-sm text-muted">
              Verify only if the name on the CNIC is the name on the account and both photos are
              readable. The name is locked afterwards.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">
                Reason, needed to reject. The carrier sees it.
              </span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={300}
                className="rounded-[var(--radius-control)] border border-dust bg-sheet px-3 py-2.5 focus:border-lacquer focus:outline-none"
                placeholder="e.g. The CNIC photo is blurred"
              />
            </label>
            {review.isError && <FormError>{errorMessage(review.error)}</FormError>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="danger"
                disabled={reason.trim().length < 3 || review.isPending}
                onClick={() => act('reject')}
              >
                Reject and delete photos
              </Button>
              <Button loading={review.isPending} onClick={() => act('approve')}>
                Verify carrier
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm">
            <QueuePill {...STATUS[v.status]} />{' '}
            {v.reviewedBy && (
              <span className="text-muted">
                by {v.reviewedBy.fullName}
                {v.reviewedAt && `, ${when(v.reviewedAt)}`}
              </span>
            )}
            {v.reviewNote && <span className="mt-2 block">{v.reviewNote}</span>}
          </p>
        )}
      </div>
    </Dialog>
  )
}

const columns: Column<AdminVerification>[] = [
  {
    key: 'carrier',
    header: 'Carrier',
    cell: (v) => (
      <Person
        name={v.carrier.fullName}
        sub={v.carrier.businessName ?? phoneLocal(v.carrier.phone)}
        to={`/admin/users/${v.carrier.id}`}
      />
    ),
  },
  {
    key: 'phone',
    header: 'Mobile',
    cell: (v) => <span className="adm-mono">{phoneLocal(v.carrier.phone)}</span>,
  },
  {
    key: 'sent',
    header: 'Sent',
    cell: (v) => <span className="figures text-muted">{ago(v.createdAt)}</span>,
  },
  { key: 'status', header: 'Status', cell: (v) => <QueuePill {...STATUS[v.status]} /> },
]

export function VerificationsPage() {
  const f = useUrlFilters(['q', 'status'] as const)
  const status = f.values.status || 'PENDING'
  const [open, setOpen] = useState<AdminVerification | null>(null)
  const list = useAdminVerifications({
    q: f.values.q || undefined,
    status: status === 'ALL' ? undefined : status,
    page: f.page,
    pageSize: PAGE_SIZE,
  })
  const waiting = list.data?.pendingCount
  return (
    <>
      <AdminHeader
        eyebrow="Support"
        title="Carrier verification"
        subtitle="Compare the CNIC and vehicle papers with the account. A verified carrier gets a badge on every trip."
      />
      <section className="adm-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] p-4">
          <Segmented
            label="Status"
            value={status}
            onChange={(s) => f.set({ status: s === 'PENDING' ? null : s })}
            options={[
              { value: 'PENDING', label: waiting ? `To check (${waiting})` : 'To check' },
              { value: 'APPROVED', label: 'Verified' },
              { value: 'REJECTED', label: 'Not accepted' },
              { value: 'ALL', label: 'All' },
            ]}
          />
          <SearchBox
            value={f.values.q}
            onChange={(q) => f.set({ q })}
            placeholder="Search carrier name or mobile"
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
              empty={status === 'PENDING' ? 'No papers waiting.' : 'Nothing here yet.'}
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
      {open && <PapersDialog key={open.id} v={open} onClose={() => setOpen(null)} />}
    </>
  )
}
