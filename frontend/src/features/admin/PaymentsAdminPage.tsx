import { useState } from 'react'
import { CheckCircle2, Clock3, HandCoins, Landmark, Wallet, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatMoney } from '@/lib/format'
import { useAdminDues, useAdminPayments, useReviewPayment } from './api'
import { moneyCompact, num, phoneLocal, when } from './format'
import { useUrlFilters } from './hooks'
import type { AdminPayment, CarrierDue } from './types'
import {
  AdminHeader,
  type Column,
  DataTable,
  Pagination,
  Person,
  SearchBox,
  Segmented,
  StatCard,
} from './ui'

const PAGE_SIZE = 20
const METHOD = { EASYPAISA: 'Easypaisa', JAZZCASH: 'JazzCash' } as const
const screenshotUrl = (id: string) =>
  `${import.meta.env.VITE_API_BASE_URL ?? '/api'}/admin/payments/${id}/screenshot`

function PaymentStatus({ status }: { status: AdminPayment['status'] }) {
  const s = {
    PENDING: { cls: 'bg-marigold-50 text-marigold-ink', icon: Clock3, label: 'To verify' },
    VERIFIED: { cls: 'bg-success-50 text-success', icon: CheckCircle2, label: 'Verified' },
    REJECTED: { cls: 'bg-chili-50 text-chili', icon: XCircle, label: 'Rejected' },
  }[status]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${s.cls}`}
    >
      <s.icon className="size-3.5" aria-hidden="true" /> {s.label}
    </span>
  )
}

/** Screenshot + facts; verify or reject while pending. */
function ReviewDialog({ p, onClose }: { p: AdminPayment | null; onClose: () => void }) {
  const review = useReviewPayment()
  const toast = useToast()
  const [text, setText] = useState('')
  const [shownId, setShownId] = useState<string | null>(null)
  // Fresh note for each payment opened.
  if ((p?.id ?? null) !== shownId) {
    setShownId(p?.id ?? null)
    setText('')
    review.reset()
  }
  if (!p) return null
  const pending = p.status === 'PENDING'
  const act = (verdict: 'verify' | 'reject') =>
    review.mutate(
      { id: p.id, verdict, text: text.trim() },
      {
        onSuccess: () => {
          toast.success(verdict === 'verify' ? 'Payment verified' : 'Payment rejected')
          onClose()
        },
      },
    )
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${formatMoney(p.amountPaisa)} from ${p.carrier.fullName}`}
    >
      <div className="flex flex-col gap-4">
        <a href={screenshotUrl(p.id)} target="_blank" rel="noreferrer" title="Open full size">
          <img
            src={screenshotUrl(p.id)}
            alt={`Payment screenshot, ${METHOD[p.method]} ${p.transactionRef}`}
            className="max-h-[52vh] w-full rounded-xl border border-ink/10 bg-limewash object-contain"
          />
        </a>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {(
            [
              ['Method', METHOD[p.method]],
              [
                'Transaction ID',
                <span className="adm-mono font-semibold">{p.transactionRef}</span>,
              ],
              ['Carrier mobile', phoneLocal(p.carrier.phone)],
              ['Sent', when(p.createdAt)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {pending ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">
                Note (optional to verify, needed to reject; the carrier sees it)
              </span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                maxLength={300}
                className="rounded-[var(--radius-control)] border border-dust bg-sheet px-3 py-2.5 focus:border-lacquer focus:outline-none"
                placeholder="e.g. Amount does not match the receipt"
              />
            </label>
            {review.isError && (
              <p role="alert" className="rounded-lg bg-chili-50 px-3 py-2 text-sm text-chili">
                {errorMessage(review.error)}
              </p>
            )}
            <p className="text-xs text-muted">
              Verify only after the money shows in our {METHOD[p.method]} account with this
              transaction ID and amount.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="danger"
                disabled={text.trim().length < 3 || review.isPending}
                onClick={() => act('reject')}
              >
                Reject
              </Button>
              <Button loading={review.isPending} onClick={() => act('verify')}>
                Verify payment
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm">
            <PaymentStatus status={p.status} />{' '}
            {p.reviewedBy && (
              <span className="text-muted">
                by {p.reviewedBy.fullName}
                {p.reviewedAt && ` · ${when(p.reviewedAt)}`}
              </span>
            )}
            {p.reviewNote && <span className="mt-2 block text-ink/80">{p.reviewNote}</span>}
          </p>
        )}
      </div>
    </Dialog>
  )
}

function DuesTable({ q, show, page, set }: TabProps & { show: string }) {
  const list = useAdminDues({
    q: q || undefined,
    show: show || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const columns: Column<CarrierDue>[] = [
    {
      key: 'carrier',
      header: 'Carrier',
      cell: (d) => (
        <Person
          name={d.carrier.fullName}
          sub={d.carrier.businessName ?? phoneLocal(d.carrier.phone)}
          to={`/admin/users/${d.carrier.id}`}
        />
      ),
    },
    {
      key: 'loads',
      header: 'Delivered',
      cell: (d) => <span className="figures">{num(d.deliveredShipments)}</span>,
    },
    {
      key: 'owed',
      header: 'Commission',
      cell: (d) => <span className="figures">{formatMoney(d.owedPaisa)}</span>,
    },
    {
      key: 'paid',
      header: 'Paid',
      cell: (d) => <span className="figures text-success">{formatMoney(d.paidPaisa)}</span>,
    },
    {
      key: 'pending',
      header: 'To verify',
      cell: (d) => (
        <span
          className={`figures ${d.pendingPaisa ? 'font-semibold text-marigold-ink' : 'text-muted'}`}
        >
          {d.pendingPaisa ? formatMoney(d.pendingPaisa) : '—'}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Owes',
      cell: (d) => (
        <span className={`adm-num text-base ${d.balancePaisa > 0 ? 'text-chili' : 'text-success'}`}>
          {d.balancePaisa > 0 ? formatMoney(d.balancePaisa) : 'Paid up'}
        </span>
      ),
    },
    {
      key: 'last',
      header: 'Last payment',
      cell: (d) => (
        <span className="figures whitespace-nowrap text-muted">
          {d.lastPaymentAt ? when(d.lastPaymentAt) : 'Never'}
        </span>
      ),
    },
  ]
  if (list.isError)
    return (
      <div className="p-5">
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </div>
    )
  return (
    <>
      <DataTable
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.isFetching}
        empty={show === 'all' ? 'No carriers yet.' : 'No carrier owes anything right now.'}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPage={(p) => set({ page: p })}
      />
    </>
  )
}

interface TabProps {
  q: string
  page: number
  set: (patch: Record<string, string | number | null>) => void
}

function PaymentsTable({ q, status, page, set }: TabProps & { status: string }) {
  const [open, setOpen] = useState<AdminPayment | null>(null)
  const list = useAdminPayments({
    q: q || undefined,
    status: status || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const columns: Column<AdminPayment>[] = [
    {
      key: 'sent',
      header: 'Sent',
      cell: (p) => (
        <span className="figures whitespace-nowrap text-muted">{when(p.createdAt)}</span>
      ),
    },
    {
      key: 'carrier',
      header: 'Carrier',
      cell: (p) => <Person name={p.carrier.fullName} sub={phoneLocal(p.carrier.phone)} />,
    },
    {
      key: 'amount',
      header: 'Amount',
      cell: (p) => <span className="adm-num text-base">{formatMoney(p.amountPaisa)}</span>,
    },
    {
      key: 'via',
      header: 'Via',
      cell: (p) => (
        <span className="whitespace-nowrap">
          {METHOD[p.method]} · <span className="adm-mono">{p.transactionRef}</span>
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (p) => <PaymentStatus status={p.status} /> },
  ]
  if (list.isError)
    return (
      <div className="p-5">
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </div>
    )
  return (
    <>
      <DataTable
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.isFetching}
        empty={status === 'PENDING' ? 'Nothing to verify. All caught up.' : 'No payments yet.'}
        onRowClick={setOpen}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPage={(p) => set({ page: p })}
      />
      <ReviewDialog p={open} onClose={() => setOpen(null)} />
    </>
  )
}

export function PaymentsAdminPage() {
  const f = useUrlFilters(['tab', 'q', 'status', 'show'] as const)
  const tab = f.values.tab === 'payments' ? 'payments' : 'dues'
  // Headline numbers: totals over every carrier, plus the size of the review queue.
  const totals = useAdminDues({ show: 'all', pageSize: 1 }).data?.totals
  const queue = useAdminPayments({ status: 'PENDING', pageSize: 1 }).data?.pendingCount ?? 0

  return (
    <>
      <AdminHeader
        eyebrow="Money"
        title="Carrier payments"
        subtitle="Carriers and shippers settle freight between themselves. Carriers owe us the commission on each delivered load and pay it by Easypaisa or JazzCash."
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Outstanding"
          value={totals?.outstandingPaisa ?? 0}
          format={moneyCompact}
          icon={Landmark}
          hint="Commission earned, not yet paid"
          tone={(totals?.outstandingPaisa ?? 0) > 0 ? 'warn' : 'default'}
        />
        <StatCard
          label="Collected"
          value={totals?.paidPaisa ?? 0}
          format={moneyCompact}
          icon={HandCoins}
          hint="Verified payments"
          delay={60}
        />
        <StatCard
          label="Awaiting review"
          value={totals?.pendingPaisa ?? 0}
          format={moneyCompact}
          icon={Clock3}
          hint={`${queue} payment${queue === 1 ? '' : 's'} to check`}
          to="/admin/payments?tab=payments&status=PENDING"
          delay={120}
        />
        <StatCard
          label="Total commission"
          value={totals?.owedPaisa ?? 0}
          format={moneyCompact}
          icon={Wallet}
          hint="On all delivered loads"
          delay={180}
        />
      </div>
      <section className="adm-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] p-4">
          <Segmented
            label="View"
            value={tab}
            onChange={(t) =>
              f.set({ tab: t === 'dues' ? null : t, status: t === 'payments' ? 'PENDING' : null })
            }
            options={[
              { value: 'dues', label: 'Dues by carrier' },
              { value: 'payments', label: queue ? `Payments (${queue} to verify)` : 'Payments' },
            ]}
          />
          <SearchBox
            value={f.values.q}
            onChange={(q) => f.set({ q })}
            placeholder={
              tab === 'dues' ? 'Search carrier name or mobile' : 'Search carrier, mobile or TID'
            }
          />
          {tab === 'dues' ? (
            <Segmented
              label="Show"
              value={f.values.show === 'all' ? 'all' : 'owing'}
              onChange={(show) => f.set({ show: show === 'owing' ? null : show })}
              options={[
                { value: 'owing', label: 'Owing' },
                { value: 'all', label: 'All carriers' },
              ]}
            />
          ) : (
            <Segmented
              label="Status"
              value={f.values.status}
              onChange={(status) => f.set({ status })}
              options={[
                { value: 'PENDING', label: 'To verify' },
                { value: 'VERIFIED', label: 'Verified' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: '', label: 'All' },
              ]}
            />
          )}
        </div>
        {tab === 'dues' ? (
          <DuesTable q={f.values.q} show={f.values.show} page={f.page} set={f.set} />
        ) : (
          <PaymentsTable q={f.values.q} status={f.values.status} page={f.page} set={f.set} />
        )}
      </section>
    </>
  )
}
