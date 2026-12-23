import type { ReactNode } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { ApiError } from '@/lib/http'
import { Button } from './Button'

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-control)] bg-dust/60 ${className}`}
      aria-hidden="true"
    />
  )
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4"
        >
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  body: string
  action?: ReactNode
  icon?: ReactNode
}

export function EmptyState({ title, body, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[var(--radius-panel)] border border-dashed border-dust bg-sheet/60 p-6">
      {icon && <div className="text-lacquer">{icon}</div>}
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="max-w-prose text-muted">{body}</p>
      {action}
    </div>
  )
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}

/** One-line failure under a form. Renders nothing without a message. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="rounded-[var(--radius-control)] bg-chili-50 px-3 py-2 text-sm text-chili"
    >
      {children}
    </p>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      className="flex flex-col items-start gap-3 rounded-[var(--radius-panel)] border border-chili/30 bg-chili-50 p-5"
      role="alert"
    >
      <div className="flex items-center gap-2 font-semibold text-chili">
        <AlertTriangle className="size-5" aria-hidden="true" />
        Couldn't load this
      </div>
      <p className="text-ink">{errorMessage(error)}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          icon={<RotateCw className="size-4" />}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[var(--radius-panel)] border border-dust bg-sheet p-4 md:p-5 ${className}`}
    >
      {children}
    </section>
  )
}
