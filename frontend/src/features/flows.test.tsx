// The new user journeys, driven through the real pages against the mock API.
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { AccountPage } from '@/features/account/AccountPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { linkFor } from '@/features/notifications/kinds'
import { SearchPage } from '@/features/search/SearchPage'
import { BiltyPage } from '@/features/shipments/BiltyPage'
import { ShipmentDetailPage } from '@/features/shipments/ShipmentDetailPage'
import { SupportPage } from '@/features/support/SupportPage'
import { EditTripPage } from '@/features/trips/EditTripPage'
import { PostTripPage } from '@/features/trips/PostTripPage'
import { http } from '@/lib/http'
import { addDays } from '@/lib/format'
import { todayPk } from '@/lib/validation'
import { deliverForTest, resetMockDb } from '@/mocks/handlers'
import { renderRoutes } from '@/test/utils'
import type { AppNotification, SearchResult, Shipment, Trip, User } from '@/types/api'

const CARRIER = '+923001112222'
const SHIPPER = '+923003334444'
const login = (phone: string) =>
  http.post<{ user: User }>('/auth/login', { phone, password: 'demo1234' }) // seeded mock only
const LAHORE = 10
const KARACHI = 1
const WAIT = { timeout: 4000 }

const routes = [
  { path: '/app/account', element: <AccountPage /> },
  { path: '/app/search', element: <SearchPage /> },
  { path: '/app/support', element: <SupportPage /> },
  { path: '/app/shipments/:id', element: <ShipmentDetailPage /> },
  { path: '/app/shipments/:id/bilty', element: <BiltyPage /> },
  { path: '/app/my-trips/new', element: <PostTripPage /> },
  { path: '/app/my-trips/:id', element: <h1>Trip page</h1> },
  { path: '/app/my-trips/:id/edit', element: <EditTripPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/login', element: <h1>Log in</h1> },
]

/** Books 800 kg Lahore to Karachi and has the carrier accept it. Leaves the shipper logged in. */
async function acceptedShipment() {
  await login(SHIPPER)
  const [{ trip }] = await http.get<SearchResult[]>('/search/trips', {
    query: {
      originCityId: LAHORE,
      destinationCityId: KARACHI,
      date: addDays(todayPk(), 2),
      weightKg: 800,
      flexDays: 5,
    },
  })
  const s = await http.post<Shipment>('/shipments', {
    tripId: trip.id,
    pickupCityId: LAHORE,
    dropCityId: KARACHI,
    weightKg: 800,
    goodsCategory: 'TEXTILES',
    goodsDescription: 'Cotton fabric cartons',
    pickupAddress: 'Shah Alam Market',
    dropAddress: 'Jodia Bazaar',
    receiverName: 'Bilal Ahmed',
    receiverPhone: '+923217654321',
  })
  await login(CARRIER)
  await http.post(`/shipments/${s.id}/accept`)
  await login(SHIPPER)
  return http.get<Shipment>(`/shipments/${s.id}`)
}

beforeEach(() => resetMockDb())

describe('account', () => {
  it('saves profile changes', async () => {
    await login(SHIPPER)
    renderRoutes(routes, '/app/account')
    const name = await screen.findByLabelText('Full name', {}, WAIT)
    await userEvent.clear(name)
    await userEvent.type(name, 'Ayesha K Malik')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Changes saved', {}, WAIT)).toBeInTheDocument()
    const { user } = await http.get<{ user: User }>('/auth/me')
    expect(user.fullName).toBe('Ayesha K Malik')
  })

  it('puts a wrong current password under its field and keeps the old one', async () => {
    await login(SHIPPER)
    renderRoutes(routes, '/app/account')
    await userEvent.type(
      await screen.findByLabelText('Current password', {}, WAIT),
      'not-the-one-1',
    )
    await userEvent.type(screen.getByLabelText('New password'), 'fresh-pass-1')
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'fresh-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(
      await screen.findByText('This is not your current password', {}, WAIT),
    ).toBeInTheDocument()
    await login(SHIPPER) // still works
  })
})

describe('password recovery', () => {
  it('confirms the request without saying whether the number exists', async () => {
    renderRoutes(routes, '/forgot-password')
    await userEvent.type(screen.getByLabelText('Mobile number'), '0311 9998888')
    await userEvent.click(screen.getByRole('button', { name: 'Ask for a link' }))
    expect(await screen.findByRole('heading', { name: 'Request sent' }, WAIT)).toBeInTheDocument()
    expect(screen.getByText('0311 9998888')).toBeInTheDocument()
  })

  it('explains a used link and offers a new one', async () => {
    renderRoutes(routes, '/reset-password#some-old-token')
    await userEvent.type(screen.getByLabelText('New password'), 'fresh-pass-1')
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'fresh-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }))
    expect(await screen.findByText(/expired or was already used/, {}, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ask for a new link' })).toBeInTheDocument()
  })
})

describe('route alerts', () => {
  it('turns an empty search into a watched route', async () => {
    await login(SHIPPER)
    // Far enough ahead that no mock truck runs.
    const date = addDays(todayPk(), 40)
    renderRoutes(routes, `/app/search?from=${LAHORE}&to=${KARACHI}&kg=900&date=${date}`)
    await screen.findByRole('heading', { name: /No trucks from Lahore to Karachi yet/ }, WAIT)
    await userEvent.click(screen.getByRole('button', { name: /Tell me when a truck is posted/ }))
    expect(
      await screen.findByText('We are watching this route for you.', {}, WAIT),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Stop watching Lahore to Karachi' }))
    await waitFor(
      () => expect(screen.queryByText('We are watching this route for you.')).toBeNull(),
      WAIT,
    )
  })
})

describe('shipment', () => {
  it('lets the shipper cancel with a reason the carrier can read', async () => {
    const s = await acceptedShipment()
    renderRoutes(routes, `/app/shipments/${s.id}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }, WAIT))
    const dialog = screen.getByRole('dialog', { hidden: true })
    await userEvent.click(within(dialog).getByText('The goods are not ready'))
    await userEvent.click(within(dialog).getByText('Cancel booking', { selector: 'button' }))
    expect(await screen.findByText('Booking cancelled', {}, WAIT)).toBeInTheDocument()
    const after = await http.get<Shipment>(`/shipments/${s.id}`)
    expect(after.status).toBe('CANCELLED')
    expect(after.statusReason).toBe('The goods are not ready')
  })

  it('makes a carrier give a reason before dropping an accepted load', async () => {
    const s = await acceptedShipment()
    await login(CARRIER)
    renderRoutes(routes, `/app/shipments/${s.id}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }, WAIT))
    const dialog = screen.getByRole('dialog', { hidden: true })
    const confirm = within(dialog).getByText('Cancel booking', { selector: 'button' })
    expect(confirm).toBeDisabled()
    await userEvent.click(within(dialog).getByText('The truck broke down'))
    expect(confirm).toBeEnabled()
  })

  it('records the freight and takes one review after delivery', async () => {
    const s = await acceptedShipment()
    deliverForTest(s.id)
    await login(CARRIER)
    renderRoutes(routes, `/app/shipments/${s.id}`)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Mark freight as received' }, WAIT),
    )
    expect(await screen.findByRole('heading', { name: 'Freight paid' }, WAIT)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: /4 out of 5/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Post review' }))
    expect(
      await screen.findByRole('heading', { name: 'Your review of Malik Textiles' }, WAIT),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Post review' })).toBeNull()
  })

  it('never prints the delivery code on the bilty', async () => {
    const s = await acceptedShipment()
    const { container } = renderRoutes(routes, `/app/shipments/${s.id}/bilty`)
    expect(await screen.findByText(s.referenceCode, {}, WAIT)).toBeInTheDocument()
    expect(s.otpCode).toMatch(/^\d{6}$/)
    expect(container.textContent).not.toContain(s.otpCode)
  })
})

describe('trips', () => {
  it('fills in an old trip when posting it again', async () => {
    await login(CARRIER)
    const [old] = await http.get<Trip[]>('/trips/mine')
    renderRoutes(routes, `/app/my-trips/new?copy=${old.id}`)
    expect(await screen.findByLabelText('Registration number', {}, WAIT)).toHaveValue(
      old.truckRegNo,
    )
    expect(screen.getByLabelText('Departure date')).toHaveValue(addDays(old.departureDate, 7))
    await userEvent.click(screen.getByRole('button', { name: 'Post return trip' }))
    await screen.findByRole('heading', { name: 'Trip page' }, WAIT)
    expect(await http.get<Trip[]>('/trips/mine')).toHaveLength(4)
  })

  it('edits the rate but locks route and date once a load is accepted', async () => {
    const s = await acceptedShipment()
    await login(CARRIER)
    renderRoutes(routes, `/app/my-trips/${s.trip.id}/edit`)
    const rate = await screen.findByLabelText('Your rate', {}, WAIT)
    expect(screen.getByLabelText('Departure date')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Starting city')).toBeDisabled()
    await userEvent.clear(rate)
    await userEvent.type(rate, '12.5')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByRole('heading', { name: 'Trip page' }, WAIT)
    expect((await http.get<Trip>(`/trips/${s.trip.id}`)).ratePerKgPaisa).toBe(1250)
  })
})

describe('support', () => {
  it('sends a report about a shipment and lists it', async () => {
    const s = await acceptedShipment()
    renderRoutes(routes, `/app/support?shipment=${s.id}`)
    await screen.findByText(s.referenceCode, {}, WAIT)
    await userEvent.click(screen.getByLabelText('What is it about?'))
    await userEvent.click(await screen.findByText('Payment problem'))
    await userEvent.type(screen.getByLabelText('What happened?'), 'The driver asked for more.')
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }))
    expect(await screen.findByText('Waiting for support', {}, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: s.referenceCode })).toBeInTheDocument()
  })
})

describe('alert links', () => {
  const base = { id: '1', title: '', body: '', read: false, createdAt: '', shipmentId: null }
  it('opens in-app paths only, and falls back for alerts without a link', () => {
    const n = (x: Partial<AppNotification>) =>
      linkFor({ ...base, kind: 'BOOKING_ACCEPTED', link: null, ...x })
    expect(n({ link: '/app/people/abc' })).toBe('/app/people/abc')
    expect(n({ link: 'https://evil.example' })).toBeNull()
    expect(n({ shipmentId: 's1' })).toBe('/app/shipments/s1')
    expect(n({ kind: 'PAYMENT_VERIFIED' })).toBe('/app/payments')
  })
})
