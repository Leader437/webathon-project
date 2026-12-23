import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { formatAgo } from '@/lib/format'
import { useMarkRead, useNotifications } from './api'
import { TONE_CLASS, kindOf, linkFor } from './kinds'

/** Unread alerts that need the reader to do something, on the home page until dismissed. */
export function AlertsStrip() {
  const { data } = useNotifications()
  const markRead = useMarkRead()
  const unread = data?.items.filter((n) => !n.read && kindOf(n.kind).pin) ?? []
  if (unread.length === 0) return null
  return (
    <section aria-label="Alerts" className="mb-6 flex flex-col gap-2">
      {unread.slice(0, 3).map((n) => {
        const { icon: Icon, tone } = kindOf(n.kind)
        const to = linkFor(n)
        return (
          <div
            key={n.id}
            role={tone === 'bad' ? 'alert' : undefined}
            className={`flex items-start gap-3 rounded-[var(--radius-panel)] border p-4 ${tone === 'bad' ? 'border-chili/30 bg-chili-50' : 'border-dust bg-sheet'}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-9 shrink-0 place-items-center rounded-full ${TONE_CLASS[tone]}`}
            >
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{n.title}</p>
              <p className="mt-0.5 text-sm text-muted">{n.body}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {to && (
                  <Link
                    to={to}
                    onClick={() => markRead.mutate(n.id)}
                    className="font-semibold text-cobalt underline underline-offset-4"
                  >
                    {n.kind === 'ROUTE_MATCH' ? 'See the truck' : 'Open'}
                  </Link>
                )}
                <span className="text-muted">{formatAgo(n.createdAt)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => markRead.mutate(n.id)}
              aria-label={`Dismiss: ${n.title}`}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>
        )
      })}
    </section>
  )
}
