import { Suspense } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Boxes,
  Home,
  Inbox,
  LifeBuoy,
  LogOut,
  PackageSearch,
  Route as RouteIcon,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useLogout, useMe } from '@/features/auth/api'
import { useCarrierDashboard } from '@/features/dashboard/api'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { Brand } from '@/components/domain/Brand'
import { ListSkeleton } from '@/components/ui/States'
import type { AppRole } from '@/types/api'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  badge?: 'requests'
}

const NAV: Record<AppRole, NavItem[]> = {
  CARRIER: [
    { to: '/app', label: 'Home', icon: Home, end: true },
    { to: '/app/my-trips', label: 'Trips', icon: RouteIcon },
    { to: '/app/requests', label: 'Requests', icon: Inbox, badge: 'requests' },
    { to: '/app/payments', label: 'Dues', icon: Wallet },
    { to: '/app/account', label: 'Account', icon: UserRound },
  ],
  SHIPPER: [
    { to: '/app', label: 'Home', icon: Home, end: true },
    { to: '/app/search', label: 'Find space', icon: PackageSearch },
    { to: '/app/shipments', label: 'Shipments', icon: Boxes },
    { to: '/app/account', label: 'Account', icon: UserRound },
  ],
}

function RequestsBadge() {
  const { data } = useCarrierDashboard()
  if (!data?.pendingRequests) return null
  return (
    <span className="figures ml-auto min-w-5 rounded-full bg-marigold px-1.5 text-center text-xs text-ink lg:ml-auto">
      {data.pendingRequests}
      <span className="sr-only"> pending</span>
    </span>
  )
}

export function AppShell() {
  const { data: user } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!user || user.role === 'ADMIN') return null
  const items = NAV[user.role]

  const onLogout = () =>
    logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[272px_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-sheet focus:p-2"
      >
        Skip to content
      </a>

      {/* Desktop rail */}
      <aside className="sticky top-0 z-30 hidden h-dvh flex-col border-r border-dust bg-sheet px-4 py-5 lg:flex">
        <div className="flex items-center justify-between gap-2">
          <Brand to="/app" />
          <NotificationBell />
        </div>
        <p className="mt-6 mb-2 px-3 text-sm text-muted">
          {user.role === 'CARRIER' ? 'Carrier' : 'Shipper'} workspace
        </p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 font-semibold transition-colors ${
                  isActive ? 'bg-lacquer-50 text-lacquer' : 'text-ink hover:bg-ink/5'
                }`
              }
            >
              <item.icon className="size-5" aria-hidden="true" />
              {item.label}
              {item.badge === 'requests' && <RequestsBadge />}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-dust pt-4">
          <p className="truncate px-3 font-semibold">{user.fullName}</p>
          {user.businessName && (
            <p className="truncate px-3 text-sm text-muted">{user.businessName}</p>
          )}
          <NavLink
            to="/app/support"
            className={({ isActive }) =>
              `mt-2 flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 font-semibold ${isActive ? 'bg-lacquer-50 text-lacquer' : 'text-muted hover:bg-ink/5 hover:text-ink'}`
            }
          >
            <LifeBuoy className="size-5" aria-hidden="true" />
            Support
          </NavLink>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 font-semibold text-muted hover:bg-ink/5 hover:text-ink"
          >
            <LogOut className="size-5" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-dust bg-limewash/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand to="/app" />
        <div className="flex items-center gap-1">
          <NotificationBell align="right" />
          {user.role === 'CARRIER' ? (
            <NavLink
              to="/app/my-trips/new"
              className="rounded-full bg-lacquer px-3 py-1.5 text-sm font-semibold text-white"
            >
              Post trip
            </NavLink>
          ) : (
            <NavLink
              to="/app/search"
              className="rounded-full bg-lacquer px-3 py-1.5 text-sm font-semibold text-white"
            >
              Find space
            </NavLink>
          )}
        </div>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-[1100px] px-4 pt-5 pb-28 md:px-8 md:pt-8 lg:pb-12"
      >
        <Suspense fallback={<ListSkeleton />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Mobile bottom tabs */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-dust bg-sheet pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                isActive ? 'text-lacquer' : 'text-muted'
              }`
            }
          >
            <item.icon className="size-6" aria-hidden="true" />
            {item.label}
            {item.badge === 'requests' && (
              <span className="absolute top-2 left-1/2 ml-2">
                <RequestsBadge />
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
