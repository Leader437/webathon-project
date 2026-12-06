import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CircleCheck, CircleX, ShieldAlert } from 'lucide-react'
import { formatAgo } from '@/lib/format'
import type { AppNotification } from '@/types/api'
import { useMarkRead, useNotifications } from './api'

const KIND = {
  OTP_LOCKED: { icon: ShieldAlert, tone: 'bg-chili-50 text-chili' },
  PAYMENT_VERIFIED: { icon: CircleCheck, tone: 'bg-lacquer-50 text-lacquer' },
  PAYMENT_REJECTED: { icon: CircleX, tone: 'bg-chili-50 text-chili' },
} as const

function linkFor(n: AppNotification): string | null {
  if (n.kind === 'PAYMENT_VERIFIED' || n.kind === 'PAYMENT_REJECTED') return '/app/payments'
  return n.shipmentId ? `/app/shipments/${n.shipmentId}` : null
}

function Item({ n, onOpen }: { n: AppNotification; onOpen: () => void }) {
  const markRead = useMarkRead()
  const { icon: Icon, tone } = KIND[n.kind] ?? KIND.OTP_LOCKED
  const body = (
    <>
      <span
        aria-hidden="true"
        className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${n.read ? 'bg-ink/5 text-muted' : tone}`}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${n.read ? 'font-medium' : 'font-bold'}`}>{n.title}</span>
        <span className="mt-0.5 block text-sm text-muted">{n.body}</span>
        <span className="mt-1 block text-xs text-muted">{formatAgo(n.createdAt)}</span>
      </span>
      {!n.read && (
        <span className="mt-2 size-2 shrink-0 rounded-full bg-chili" aria-label="Unread" />
      )}
    </>
  )
  const cls = 'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-ink/[0.04]'
  const open = () => {
    if (!n.read) markRead.mutate(n.id)
    onOpen()
  }
  const to = linkFor(n)
  return to ? (
    <Link to={to} onClick={open} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={open} className={cls}>
      {body}
    </button>
  )
}

/** Header bell with unread count and a dropdown of recent alerts. */
export function NotificationBell({ align = 'left' }: { align?: 'left' | 'right' }) {
  const { data } = useNotifications()
  const markRead = useMarkRead()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const unread = data?.unreadCount ?? 0

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unread ? `Alerts, ${unread} unread` : 'Alerts'}
        className="relative grid size-10 place-items-center rounded-full text-ink hover:bg-ink/5"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="figures absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-chili px-1 text-[11px] leading-5 font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          className={`absolute top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-panel)] border border-dust bg-sheet shadow-[0_18px_40px_-16px_rgb(10_17_36/0.4)] ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-center justify-between border-b border-dust px-4 py-3">
            <p className="font-bold">Alerts</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead.mutate('all')}
                className="text-sm font-semibold text-cobalt"
              >
                Mark all read
              </button>
            )}
          </div>
          {data && data.items.length > 0 ? (
            <div className="max-h-96 divide-y divide-dust overflow-y-auto">
              {data.items.map((n) => (
                <Item key={n.id} n={n} onOpen={() => setOpen(false)} />
              ))}
            </div>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-muted">No alerts yet.</p>
          )}
        </div>
      )}
    </div>
  )
}
