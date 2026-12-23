import { useState } from 'react'
import { Copy, KeyRound, MessageCircle } from 'lucide-react'
import { Button, buttonClasses } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, FormError, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { whatsappUrl } from '@/lib/format'
import { useAdminPasswordResets, useIssueReset } from './api'
import { ago, phoneLocal, when } from './format'
import { useUrlFilters } from './hooks'
import type { AdminPasswordReset } from './types'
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

const STATUS = {
  WAITING: { tone: 'wait', label: 'Waiting' },
  SENT: { tone: 'done', label: 'Link made' },
  EXPIRED: { tone: 'bad', label: 'Link expired' },
  USED: { tone: 'done', label: 'Password changed' },
} as const

function IssueDialog({ r, onClose }: { r: AdminPasswordReset; onClose: () => void }) {
  const issue = useIssueReset()
  const toast = useToast()
  const made = issue.data
  const message = made
    ? `Salam ${r.user.fullName}, here is your WapsiLoad link to set a new password: ${made.link}\nIt works once, for 24 hours. Do not share it. If you did not ask for it, ignore this message.`
    : ''
  return (
    <Dialog open onClose={onClose} title={`New password for ${r.user.fullName}`}>
      {made ? (
        <div className="flex flex-col gap-4">
          <p>
            Send this to <strong className="figures">{phoneLocal(made.phone)}</strong> only, on
            WhatsApp. That number is the proof that the account is theirs.
          </p>
          <p className="adm-mono rounded-xl bg-limewash px-3 py-2.5 text-sm break-all">
            {made.link}
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={whatsappUrl(made.phone, message)}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses()}
            >
              <MessageCircle className="size-4" aria-hidden="true" /> Send on WhatsApp
            </a>
            <Button
              variant="secondary"
              icon={<Copy className="size-4" />}
              onClick={() =>
                void navigator.clipboard.writeText(message).then(
                  () => toast.success('Message copied'),
                  () => toast.error('Could not copy. Select the link and copy it.'),
                )
              }
            >
              Copy message
            </Button>
          </div>
          <p className="text-sm text-muted">
            The link is shown only now. It works until {when(made.expiresAt)}. If it is lost, make a
            new one: the old link then stops working.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p>
            This makes a link that lets its holder set a new password. Never send it to a different
            number, even if the caller says they changed phones: check who they are first.
          </p>
          {issue.isError && <FormError>{errorMessage(issue.error)}</FormError>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Not now
            </Button>
            <Button
              icon={<KeyRound className="size-4" />}
              loading={issue.isPending}
              onClick={() => issue.mutate(r.id)}
            >
              Make the link
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

export function PasswordResetsPage() {
  const f = useUrlFilters(['q', 'status'] as const)
  const status = f.values.status === 'all' ? 'all' : 'waiting'
  const [open, setOpen] = useState<AdminPasswordReset | null>(null)
  const list = useAdminPasswordResets({
    q: f.values.q || undefined,
    status,
    page: f.page,
    pageSize: PAGE_SIZE,
  })
  const waiting = list.data?.waitingCount
  const columns: Column<AdminPasswordReset>[] = [
    {
      key: 'user',
      header: 'Account',
      cell: (r) => (
        <Person name={r.user.fullName} sub={r.user.businessName} to={`/admin/users/${r.user.id}`} />
      ),
    },
    {
      key: 'phone',
      header: 'Registered mobile',
      cell: (r) => <span className="adm-mono">{phoneLocal(r.user.phone)}</span>,
    },
    { key: 'role', header: 'Role', cell: (r) => <RoleBadge role={r.user.role} /> },
    {
      key: 'asked',
      header: 'Asked',
      cell: (r) => <span className="figures whitespace-nowrap text-muted">{ago(r.createdAt)}</span>,
    },
    { key: 'status', header: 'Status', cell: (r) => <QueuePill {...STATUS[r.status]} /> },
    {
      key: 'act',
      header: 'Action',
      cell: (r) =>
        r.status !== 'USED' && (
          <Button size="sm" variant="secondary" onClick={() => setOpen(r)}>
            {r.status === 'WAITING' ? 'Answer' : 'New link'}
          </Button>
        ),
    },
  ]
  return (
    <>
      <AdminHeader
        eyebrow="Support"
        title="Password requests"
        subtitle="People who forgot their password. Make a one-time link and send it to their registered number."
      />
      <section className="adm-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] p-4">
          <Segmented
            label="Show"
            value={status}
            onChange={(s) => f.set({ status: s === 'all' ? 'all' : null })}
            options={[
              { value: 'waiting', label: waiting ? `Waiting (${waiting})` : 'Waiting' },
              { value: 'all', label: 'All' },
            ]}
          />
          <SearchBox
            value={f.values.q}
            onChange={(q) => f.set({ q })}
            placeholder="Search name or mobile"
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
              empty={status === 'waiting' ? 'Nobody is waiting.' : 'No requests yet.'}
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
      {open && <IssueDialog key={open.id} r={open} onClose={() => setOpen(null)} />}
    </>
  )
}
