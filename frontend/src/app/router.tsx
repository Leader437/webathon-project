import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, useRouteError, type RouteObject } from 'react-router-dom'
import { BootScreen, RedirectIfAuthed, RequireAuth } from '@/app/guards'
import { NotFoundPage } from '@/app/NotFoundPage'
import { Root } from '@/app/Root'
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

const titled = (title: string) => ({ handle: { title } })

const account = () => import('@/features/account/AccountPage')
const info = {
  help: () => import('@/features/info/HelpPage'),
  terms: () => import('@/features/info/TermsPage'),
  privacy: () => import('@/features/info/PrivacyPage'),
  goods: () => import('@/features/info/ProhibitedGoodsPage'),
}
const adminLists = () => import('@/features/admin/ListPages')
const adminDetails = () => import('@/features/admin/DetailPages')

const publicRoutes: RouteObject[] = [
  {
    path: '/',
    element: shell(page(() => import('@/features/landing/LandingPage'), 'LandingPage')),
  },
  {
    path: '/login',
    ...titled('Log in'),
    element: shell(
      <RedirectIfAuthed>
        {page(() => import('@/features/auth/LoginPage'), 'LoginPage')}
      </RedirectIfAuthed>,
    ),
  },
  {
    path: '/register',
    ...titled('Create an account'),
    element: shell(
      <RedirectIfAuthed>
        {page(() => import('@/features/auth/RegisterPage'), 'RegisterPage')}
      </RedirectIfAuthed>,
    ),
  },
  {
    path: '/forgot-password',
    ...titled('Forgot password'),
    element: shell(page(() => import('@/features/auth/ForgotPasswordPage'), 'ForgotPasswordPage')),
  },
  {
    path: '/reset-password',
    ...titled('Set a new password'),
    element: shell(page(() => import('@/features/auth/ResetPasswordPage'), 'ResetPasswordPage')),
  },
  {
    path: '/track/:token',
    ...titled('Track a shipment'),
    element: shell(page(() => import('@/features/tracking/TrackingPage'), 'TrackingPage')),
  },
  { path: '/help', ...titled('Help'), element: shell(page(info.help, 'HelpPage')) },
  { path: '/terms', ...titled('Terms of use'), element: shell(page(info.terms, 'TermsPage')) },
  { path: '/privacy', ...titled('Privacy'), element: shell(page(info.privacy, 'PrivacyPage')) },
  {
    path: '/prohibited-goods',
    ...titled('Prohibited goods'),
    element: shell(page(info.goods, 'ProhibitedGoodsPage')),
  },
]

const shipperRoutes: RouteObject[] = [
  {
    path: 'search',
    ...titled('Find space'),
    element: page(() => import('@/features/search/SearchPage'), 'SearchPage'),
  },
  {
    path: 'trips/:id',
    ...titled('Book space'),
    element: page(() => import('@/features/search/TripDetailPage'), 'TripDetailPage'),
  },
  {
    path: 'shipments',
    ...titled('Your shipments'),
    element: page(() => import('@/features/shipments/MyShipmentsPage'), 'MyShipmentsPage'),
  },
]

const carrierRoutes: RouteObject[] = [
  {
    path: 'my-trips',
    ...titled('Your trips'),
    element: page(() => import('@/features/trips/MyTripsPage'), 'MyTripsPage'),
  },
  {
    path: 'my-trips/new',
    ...titled('Post a trip'),
    element: page(() => import('@/features/trips/PostTripPage'), 'PostTripPage'),
  },
  {
    path: 'my-trips/:id',
    ...titled('Trip'),
    element: page(() => import('@/features/trips/ManageTripPage'), 'ManageTripPage'),
  },
  {
    path: 'my-trips/:id/edit',
    ...titled('Edit trip'),
    element: page(() => import('@/features/trips/EditTripPage'), 'EditTripPage'),
  },
  {
    path: 'my-trips/:id/book',
    ...titled('Book for a customer'),
    element: page(() => import('@/features/trips/BookForCustomerPage'), 'BookForCustomerPage'),
  },
  {
    path: 'requests',
    ...titled('Booking requests'),
    element: page(() => import('@/features/trips/RequestsPage'), 'RequestsPage'),
  },
  {
    path: 'payments',
    ...titled('Dues'),
    element: page(() => import('@/features/payments/PaymentsPage'), 'PaymentsPage'),
  },
]

const adminRoutes: RouteObject[] = [
  { index: true, element: page(() => import('@/features/admin/OverviewPage'), 'OverviewPage') },
  { path: 'users', ...titled('Users'), element: page(adminLists, 'UsersPage') },
  { path: 'users/:id', ...titled('User'), element: page(adminDetails, 'UserDetailPage') },
  { path: 'trips', ...titled('Trips'), element: page(adminLists, 'TripsPage') },
  { path: 'trips/:id', ...titled('Trip'), element: page(adminDetails, 'TripDetailPage') },
  { path: 'shipments', ...titled('Shipments'), element: page(adminLists, 'ShipmentsPage') },
  {
    path: 'shipments/:id',
    ...titled('Shipment'),
    element: page(adminDetails, 'ShipmentDetailPage'),
  },
  { path: 'audit', ...titled('Audit log'), element: page(adminLists, 'AuditPage') },
  {
    path: 'payments',
    ...titled('Payments'),
    element: page(() => import('@/features/admin/PaymentsAdminPage'), 'PaymentsAdminPage'),
  },
  {
    path: 'verifications',
    ...titled('Verifications'),
    element: page(() => import('@/features/admin/VerificationsPage'), 'VerificationsPage'),
  },
  {
    path: 'tickets',
    ...titled('Reports'),
    element: page(() => import('@/features/admin/TicketsPage'), 'TicketsPage'),
  },
  {
    path: 'password-resets',
    ...titled('Password requests'),
    element: page(() => import('@/features/admin/PasswordResetsPage'), 'PasswordResetsPage'),
  },
  {
    path: 'account',
    ...titled('Your password'),
    element: page(() => import('@/features/admin/AdminAccountPage'), 'AdminAccountPage'),
  },
]

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      ...publicRoutes,
      {
        path: '/app',
        ...titled('Home'),
        element: <RequireAuth />,
        errorElement: <RouteError />,
        children: [
          {
            // Outside the shell: this page is made to be printed.
            path: 'shipments/:id/bilty',
            ...titled('Bilty'),
            element: shell(page(() => import('@/features/shipments/BiltyPage'), 'BiltyPage')),
          },
          {
            element: <AppShell />,
            children: [
              {
                index: true,
                element: page(() => import('@/features/dashboard/DashboardPage'), 'DashboardPage'),
              },
              { path: 'account', ...titled('Account'), element: page(account, 'AccountPage') },
              {
                path: 'support',
                ...titled('Support'),
                element: page(() => import('@/features/support/SupportPage'), 'SupportPage'),
              },
              {
                path: 'people/:id',
                ...titled('Profile'),
                element: page(() => import('@/features/people/ProfilePage'), 'ProfilePage'),
              },
              {
                path: 'shipments/:id',
                ...titled('Shipment'),
                element: page(
                  () => import('@/features/shipments/ShipmentDetailPage'),
                  'ShipmentDetailPage',
                ),
              },
              { element: <RequireAuth role="SHIPPER" />, children: shipperRoutes },
              { element: <RequireAuth role="CARRIER" />, children: carrierRoutes },
            ],
          },
        ],
      },
      {
        path: '/admin',
        ...titled('Admin'),
        element: <RequireAuth role="ADMIN" />,
        errorElement: <RouteError />,
        children: [
          {
            element: page(() => import('@/features/admin/AdminLayout'), 'AdminLayout'),
            children: adminRoutes,
          },
        ],
      },
      { path: '*', ...titled('Page not found'), element: <NotFoundPage /> },
    ],
  },
])
