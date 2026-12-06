import { Link } from 'react-router-dom'
import { ShieldAlert, X } from 'lucide-react'
import { formatAgo } from '@/lib/format'
import { useMarkRead, useNotifications } from './api'

/** Unread alerts pinned to the top of the home page until dismissed. */
export function AlertsStrip() {
  const { data } = useNotifications()
  const markRead = useMarkRead()
  const unread = data?.items.filter((n) => !n.read) ?? []
  if (unread.length === 0) return null
  return (
    <section aria-label="Alerts" className="mb-6 flex flex-col gap-2">
      {unread.slice(0, 3).map((n) => (
        <div
          key={n.id}
          role="alert"
          className="flex items-start gap-3 rounded-[var(--radius-panel)] border border-chili/30 bg-chili-50 p-4"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-chili" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{n.title}</p>
            <p className="mt-0.5 text-sm text-muted">{n.body}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {n.shipmentId && (
                <Link
                  to={`/app/shipments/${n.shipmentId}`}
                  onClick={() => markRead.mutate(n.id)}
                  className="font-semibold text-cobalt underline underline-offset-4"
                >
                  Open shipment
                </Link>
              )}
              <span className="text-muted">{formatAgo(n.createdAt)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => markRead.mutate(n.id)}
            aria-label="Dismiss alert"
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </section>
  )
}
