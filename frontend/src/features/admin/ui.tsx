import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Combobox } from '@/components/ui/Combobox'
import { Dialog } from '@/components/ui/Dialog'
import { errorMessage } from '@/components/ui/States'
import type { Role } from '@/types/api'
import { initials, num } from './format'
import { useCountUp } from './hooks'

// ---------------------------------------------------------------- layout bits

export function AdminHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="adm-eyebrow mb-2 text-lacquer">{eyebrow}</p>}
        <h1 className="adm-title text-[1.75rem] text-ink md:text-[2.1rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={`adm-card flex min-w-0 flex-col ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            {title && <h2 className="adm-title text-base text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={`min-w-0 flex-1 p-5 ${bodyClassName}`}>{children}</div>
    </section>
  )
}

// ------------------------------------------------------------------ KPI tiles

export function Delta({ value, inverse = false }: { value: number | null; inverse?: boolean }) {
  if (value === null)
    return (
      <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[11px] font-bold text-cobalt">
        New
      </span>
    )
  const up = value > 0
  const good = inverse ? !up : up
  const Icon = up ? ArrowUpRight : ArrowDownRight
  if (value === 0)
    return (
      <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-bold text-muted">
        0%
      </span>
    )
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${good ? 'bg-success-50 text-success' : 'bg-chili-50 text-chili'}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {Math.abs(value)}%
    </span>
  )
}

export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const shown = useCountUp(value)
  return <>{format(Math.round(shown))}</>
}

export function StatCard({
  label,
  value,
  format = num,
  icon: Icon,
  hint,
  badge,
  to,
  tone = 'default',
  delay = 0,
}: {
  label: string
  value: number
  format?: (n: number) => string
  icon: LucideIcon
  hint?: ReactNode
  badge?: ReactNode
  to?: string
  tone?: 'default' | 'warn'
  delay?: number
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="truncate text-sm font-medium text-muted">{label}</p>
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-full transition-transform duration-200 group-hover:rotate-12 ${tone === 'warn' ? 'bg-marigold-50 text-marigold-ink' : 'bg-lacquer-50 text-lacquer'}`}
        >
          <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <div className="mt-5 flex items-end justify-between gap-2">
        <p className="adm-num text-[2.1rem] text-ink">
          <CountUp value={value} format={format} />
        </p>
        {badge}
      </div>
      {hint && <p className="mt-2.5 truncate text-xs text-muted">{hint}</p>}
    </>
  )
  const cls = `adm-card adm-rise group flex min-h-[148px] min-w-0 flex-col justify-between p-5 ${tone === 'warn' ? 'ring-1 ring-marigold/50' : ''}`
  return to ? (
    <Link
      to={to}
      className={`${cls} adm-card-interactive`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {body}
    </Link>
  ) : (
    <div className={cls} style={{ animationDelay: `${delay}ms` }}>
      {body}
    </div>
  )
}

// ------------------------------------------------------------- pills + people

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-full border border-ink/10 bg-limewash p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-8 rounded-full px-3.5 text-xs font-bold transition-all duration-150 ${value === o.value ? 'bg-sheet text-lacquer shadow-[0_1px_3px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const roleTone: Record<Role, string> = {
  SHIPPER: 'bg-marigold-50 text-marigold-ink',
  CARRIER: 'bg-lacquer-50 text-lacquer',
  ADMIN: 'bg-night text-amber-soft',
}
const roleLabel: Record<Role, string> = { SHIPPER: 'Shipper', CARRIER: 'Carrier', ADMIN: 'Admin' }

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${roleTone[role]}`}>
      {roleLabel[role]}
    </span>
  )
}

const queueTone = {
  wait: 'bg-marigold-50 text-marigold-ink',
  done: 'bg-success-50 text-success',
  bad: 'bg-chili-50 text-chili',
}

/** Where one item in a work queue stands. */
export function QueuePill({ tone, label }: { tone: keyof typeof queueTone; label: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${queueTone[tone]}`}
    >
      {label}
    </span>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
      <span className="size-1.5 rounded-full bg-success" />
      Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-chili-50 px-2.5 py-0.5 text-sm font-semibold text-chili">
      <span className="size-1.5 rounded-full bg-chili" />
      Suspended
    </span>
  )
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-lacquer to-night font-bold text-white ${size === 'lg' ? 'size-14 text-lg' : 'size-9 text-xs'}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

export function Person({ name, sub, to }: { name: string; sub?: string | null; to?: string }) {
  const inner = (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-ink">{name}</span>
        {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
      </span>
    </span>
  )
  return to ? (
    <Link
      to={to}
      className="rounded-lg hover:[&_span.font-semibold]:text-lacquer"
      onClick={(e) => e.stopPropagation()}
    >
      {inner}
    </Link>
  ) : (
    inner
  )
}

/** Label / value pairs for detail pages. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs font-medium text-muted">{k}</dt>
          <dd className="mt-0.5 break-words text-ink">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

// --------------------------------------------------------- tables + filtering

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  const [text, setText] = useState(value)
  const [synced, setSynced] = useState(value)
  const timer = useRef<number | undefined>(undefined)
  // External change (back button, alert link): adopt it during render, no effect needed.
  if (value !== synced) {
    setSynced(value)
    setText(value)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const onType = (v: string) => {
    setText(v)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setSynced(v.trim())
      onChange(v.trim())
    }, 300)
  }
  return (
    <label className="relative flex min-w-0 flex-1 sm:max-w-sm">
      <span className="sr-only">{placeholder}</span>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => onType(e.target.value)}
        placeholder={placeholder}
        maxLength={60}
        className="h-10 w-full rounded-full border border-ink/10 bg-sheet pr-4 pl-10 text-sm shadow-[inset_0_1px_2px_color-mix(in_srgb,var(--color-ink)_4%,transparent)] transition-colors placeholder:text-muted/80 focus:border-lacquer/40 focus:outline-none"
      />
    </label>
  )
}

export function FilterSelect({
  value,
  onChange,
  options,
  label,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  label: string
}) {
  return (
    <Combobox
      variant="pill"
      wrapperClassName="w-44"
      label={label}
      value={value}
      onChange={onChange}
      options={options}
    />
  )
}

export interface Column<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  loading,
  empty,
}: {
  columns: Column<T>[]
  rows: T[]
  onRowClick?: (row: T) => void
  loading?: boolean
  empty: string
}) {
  return (
    <div className="adm-scroll overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`border-b border-ink/[0.08] bg-limewash/60 px-4 py-3 text-left text-[11px] font-bold tracking-[0.08em] text-muted uppercase first:rounded-tl-[17px] first:pl-5 last:rounded-tr-[17px] last:pr-5 ${c.className ?? ''}`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={loading ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-5 py-14 text-center text-muted">
                {loading ? 'Loading…' : empty}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr
                key={r.id}
                className={`adm-row ${onRowClick ? 'cursor-pointer' : ''}`}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter') onRowClick(r)
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`border-b border-ink/[0.05] px-4 py-3.5 align-middle first:pl-5 last:pr-5 ${c.className ?? ''}`}
                  >
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
      <p className="text-muted">
        <span className="figures text-ink">{num(from)}</span>–
        <span className="figures text-ink">{num(to)}</span> of{' '}
        <span className="figures text-ink">{num(total)}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="grid size-9 place-items-center rounded-full border border-ink/10 bg-sheet text-ink transition-colors hover:border-ink/30 disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="figures min-w-16 text-center text-muted">
          {page} / {pages}
        </span>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="grid size-9 place-items-center rounded-full border border-ink/10 bg-sheet text-ink transition-colors hover:border-ink/30 disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}

// --------------------------------------------------------------- confirmations

/** Every admin action asks for a reason; it is stored in the audit log. */
export function ReasonDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  tone = 'danger',
  pending,
  error,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  title: string
  body: ReactNode
  confirmLabel: string
  tone?: 'danger' | 'primary'
  pending: boolean
  error: unknown
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const [wasOpen, setWasOpen] = useState(open)
  // Fresh, empty reason every time the dialog opens.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setReason('')
  }
  const valid = reason.trim().length >= 3
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onConfirm(reason.trim())
        }}
      >
        <div className="text-[15px] text-ink/80">{body}</div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Reason (saved in the audit log)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={300}
            required
            className="rounded-[var(--radius-control)] border border-dust bg-sheet px-3 py-2.5 focus:border-lacquer focus:outline-none"
            placeholder="e.g. Confirmed with the carrier by phone"
          />
          <span className="text-xs text-muted">
            {reason.trim().length}/300 · at least 3 characters
          </span>
        </label>
        {Boolean(error) && (
          <p role="alert" className="rounded-lg bg-chili-50 px-3 py-2 text-sm text-chili">
            {errorMessage(error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Keep as is
          </Button>
          <Button
            type="submit"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={pending}
            disabled={!valid}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
