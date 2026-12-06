import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, useRouteError } from 'react-router-dom'
import { BootScreen, RedirectIfAuthed, RequireAuth } from '@/app/guards'
import { NotFoundPage } from '@/app/NotFoundPage'
import { AppShell } from '@/layouts/AppShell'
import { ErrorState } from '@/components/ui/States'

/** Route-level code splitting for named exports. */
function page(loader: () => Promise<Record<string, unknown>>, name: string) {
  const Lazy = lazy(async () => ({ default: (await loader())[name] as ComponentType }))
  return <Lazy />
}

function RouteError() {
  const error = useRouteError()
  return (
    <div className="mx-auto max-w-md px-6 py-20">
      <ErrorState error={error} onRetry={() => window.location.reload()} />
    </div>
  )
}

const shell = (el: React.ReactNode) => <Suspense fallback={<BootScreen />}>{el}</Suspense>

export const router = createBrowserRouter([
  {
    path: '/',
    element: shell(page(() => import('@/features/landing/LandingPage'), 'LandingPage')),
    errorElement: <RouteError />,
  },
  {
    path: '/login',
    element: shell(
      <RedirectIfAuthed>
        {page(() => import('@/features/auth/LoginPage'), 'LoginPage')}
      </RedirectIfAuthed>,
    ),
  },
  {
    path: '/register',
    element: shell(
      <RedirectIfAuthed>
        {page(() => import('@/features/auth/RegisterPage'), 'RegisterPage')}
      </RedirectIfAuthed>,
    ),
  },
  {
    path: '/track/:token',
    element: shell(page(() => import('@/features/tracking/TrackingPage'), 'TrackingPage')),
  },
  {
    path: '/app',
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            element: page(() => import('@/features/dashboard/DashboardPage'), 'DashboardPage'),
          },
          {
            path: 'account',
            element: page(() => import('@/features/account/AccountPage'), 'AccountPage'),
          },
          {
            path: 'shipments/:id',
            element: page(
              () => import('@/features/shipments/ShipmentDetailPage'),
              'ShipmentDetailPage',
            ),
          },
          {
            element: <RequireAuth role="SHIPPER" />,
            children: [
              {
                path: 'search',
                element: page(() => import('@/features/search/SearchPage'), 'SearchPage'),
              },
              {
                path: 'trips/:id',
                element: page(() => import('@/features/search/TripDetailPage'), 'TripDetailPage'),
              },
              {
                path: 'shipments',
                element: page(
                  () => import('@/features/shipments/MyShipmentsPage'),
                  'MyShipmentsPage',
                ),
              },
            ],
          },
          {
            element: <RequireAuth role="CARRIER" />,
            children: [
              {
                path: 'my-trips',
                element: page(() => import('@/features/trips/MyTripsPage'), 'MyTripsPage'),
              },
              {
                path: 'my-trips/new',
                element: page(() => import('@/features/trips/PostTripPage'), 'PostTripPage'),
              },
              {
                path: 'my-trips/:id',
                element: page(() => import('@/features/trips/ManageTripPage'), 'ManageTripPage'),
              },
              {
                path: 'my-trips/:id/book',
                element: page(
                  () => import('@/features/trips/BookForCustomerPage'),
                  'BookForCustomerPage',
                ),
              },
              {
                path: 'requests',
                element: page(() => import('@/features/trips/RequestsPage'), 'RequestsPage'),
              },
              {
                path: 'payments',
                element: page(() => import('@/features/payments/PaymentsPage'), 'PaymentsPage'),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '/admin',
    element: <RequireAuth role="ADMIN" />,
    errorElement: <RouteError />,
    children: [
      {
        element: page(() => import('@/features/admin/AdminLayout'), 'AdminLayout'),
        children: [
          {
            index: true,
            element: page(() => import('@/features/admin/OverviewPage'), 'OverviewPage'),
          },
          { path: 'users', element: page(() => import('@/features/admin/ListPages'), 'UsersPage') },
          {
            path: 'users/:id',
            element: page(() => import('@/features/admin/DetailPages'), 'UserDetailPage'),
          },
          { path: 'trips', element: page(() => import('@/features/admin/ListPages'), 'TripsPage') },
          {
            path: 'trips/:id',
            element: page(() => import('@/features/admin/DetailPages'), 'TripDetailPage'),
          },
          {
            path: 'shipments',
            element: page(() => import('@/features/admin/ListPages'), 'ShipmentsPage'),
          },
          {
            path: 'shipments/:id',
            element: page(() => import('@/features/admin/DetailPages'), 'ShipmentDetailPage'),
          },
          { path: 'audit', element: page(() => import('@/features/admin/ListPages'), 'AuditPage') },
          {
            path: 'payments',
            element: page(() => import('@/features/admin/PaymentsAdminPage'), 'PaymentsAdminPage'),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
