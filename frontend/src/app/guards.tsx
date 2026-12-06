import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useMe } from '@/features/auth/api'
import { ErrorState } from '@/components/ui/States'
import { Spinner } from '@/components/ui/Spinner'
import type { Role } from '@/types/api'

/** Full-screen wait with a cold-start hint (Render free tier can take ~1 minute to wake). */
export function BootScreen() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 4000)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="grid min-h-dvh place-items-center px-6" role="status">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <Spinner className="size-7 text-lacquer" />
        <p className="font-semibold">Loading WapsiLoad</p>
        {slow && (
          <p className="text-sm text-muted">
            Starting up the server. On first load this can take up to a minute.
          </p>
        )}
      </div>
    </div>
  )
}

/** Requires a session; optionally a specific role. */
export function RequireAuth({ role, children }: { role?: Role; children?: ReactNode }) {
  const { data: user, isPending, error, refetch } = useMe()
  const location = useLocation()

  if (isPending) return <BootScreen />
  if (error)
    return (
      <div className="mx-auto max-w-md px-6 py-20">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    )
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (role && user.role !== role)
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/app'} replace />
  // Admins have no marketplace workspace; /app sends them to the admin panel.
  if (!role && user.role === 'ADMIN' && location.pathname.startsWith('/app'))
    return <Navigate to="/admin" replace />
  return children ?? <Outlet />
}

/** Login/register: already-signed-in users go straight to their dashboard. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe()
  if (isPending) return <BootScreen />
  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/app'} replace />
  return children
}
