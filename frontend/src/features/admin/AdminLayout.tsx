import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BadgeCheck,
  Boxes,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Route as RouteIcon,
  ScrollText,
  Users,
  X,
  type LucideIcon,
  Wallet,
} from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { ListSkeleton } from '@/components/ui/States'
import { useLogout, useMe } from '@/features/auth/api'
import { useAdminOverview } from './api'
import { initials } from './format'
import type { AdminOverview } from './types'
import './admin.css'

type Badge = 'shipments' | 'payments' | 'verifications' | 'tickets' | 'resets'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  badge?: Badge
}

const NAV: { section?: string; items: NavItem[] }[] = [
  { items: [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }] },
  {
    section: 'Marketplace',
    items: [
      { to: '/admin/shipments', label: 'Shipments', icon: Boxes, badge: 'shipments' },
      { to: '/admin/trips', label: 'Trips', icon: RouteIcon },
      { to: '/admin/users', label: 'Users', icon: Users },
    ],
  },
  {
    section: 'Support',
    items: [
      { to: '/admin/tickets', label: 'Reports', icon: LifeBuoy, badge: 'tickets' },
      {
        to: '/admin/verifications',
        label: 'Verifications',
        icon: BadgeCheck,
        badge: 'verifications',
      },
      {
        to: '/admin/password-resets',
        label: 'Password requests',
        icon: KeyRound,
        badge: 'resets',
      },
    ],
  },
  {
    section: 'Money',
    items: [{ to: '/admin/payments', label: 'Payments', icon: Wallet, badge: 'payments' }],
  },
  { section: 'Governance', items: [{ to: '/admin/audit', label: 'Audit log', icon: ScrollText }] },
]

/** How much work waits behind a menu entry. */
const COUNT: Record<Badge, (a: AdminOverview['attention']) => number> = {
  shipments: (a) => a.otpLocked + a.staleRequests,
  payments: (a) => a.pendingPayments,
  verifications: (a) => a.pendingVerifications,
  tickets: (a) => a.openTickets,
  resets: (a) => a.passwordResets,
}

function NavBadge({ kind }: { kind: Badge }) {
  const { data } = useAdminOverview(30)
  const n = data ? COUNT[kind](data.attention) : 0
  if (!n) return null
  return (
    <span className="figures ml-auto min-w-5 rounded-full bg-marigold px-1.5 text-center text-xs text-ink">
      {n}
      <span className="sr-only"> waiting</span>
    </span>
  )
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="adm-night-scroll flex-1 overflow-y-auto px-3 py-4">
      {NAV.map((group, gi) => (
        <div key={gi} className={gi ? 'mt-5' : ''}>
          {group.section && (
            <p className="adm-eyebrow mb-2 px-3 text-[10px] text-white/35">{group.section}</p>
          )}
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-white/[0.07] text-white'
                      : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute top-1/2 left-0 h-6 w-[3px] -translate-y-1/2 rounded-full bg-marigold" />
                    )}
                    <item.icon
                      className={`size-[18px] ${isActive ? 'text-marigold' : 'text-white/45 group-hover:text-white/80'}`}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    {item.label}
                    {item.badge && <NavBadge kind={item.badge} />}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

function Sidebar({ onNavigate, onClose }: { onNavigate?: () => void; onClose?: () => void }) {
  const { data: user } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col bg-night text-white">
      <div className="flex h-16 items-center gap-3 border-b border-white/[0.08] px-5">
        <BrandMark className="size-8" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="adm-title text-[17px] text-white">WapsiLoad</p>
          <p className="adm-eyebrow text-[9.5px] text-marigold">Control room</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full text-white/70 hover:bg-white/10"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>
      <SideNav onNavigate={onNavigate} />
      <div className="border-t border-white/[0.08] p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-marigold to-[#e08a00] text-xs font-bold text-night">
            {initials(user?.fullName ?? 'Admin')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.fullName}</p>
            <Link
              to="/admin/account"
              onClick={onNavigate}
              className="text-xs text-white/60 underline underline-offset-2 hover:text-white"
            >
              Change password
            </Link>
          </div>
          <button
            type="button"
            onClick={() =>
              logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })
            }
            className="grid size-9 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-dvh bg-limewash lg:grid lg:grid-cols-[264px_1fr]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-sheet focus:p-2"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh lg:block">
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-night/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          />
          <div className="adm-rise absolute inset-y-0 left-0 w-[min(86vw,288px)] shadow-[var(--shadow-float)]">
            <Sidebar onNavigate={() => setMobileOpen(false)} onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ink/[0.06] bg-limewash/85 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-10 place-items-center rounded-full border border-ink/10 bg-sheet lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>
            <span className="hidden items-center gap-2 rounded-full border border-ink/10 bg-sheet px-3 py-1.5 text-xs font-semibold text-muted sm:inline-flex">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-teal" />
              </span>
              Live data · refreshes every minute
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink hover:bg-ink/5"
            >
              Public site
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </header>

        <main
          id="admin-main"
          className="mx-auto w-full max-w-[1320px] px-4 pt-6 pb-16 md:px-8 md:pt-8"
        >
          <Suspense fallback={<ListSkeleton />}>
            <div key={location.pathname} className="adm-rise">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
