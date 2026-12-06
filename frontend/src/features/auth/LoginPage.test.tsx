import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Outlet } from 'react-router-dom'
import { RequireAuth } from '@/app/guards'
import { renderRoutes } from '@/test/utils'
import { LoginPage } from './LoginPage'

// Seeded mock accounts (src/mocks/handlers.ts). Test-only values for the in-memory mock.
const CARRIER_PHONE = '0300 1112222'
const SHIPPER_PHONE = '0300 3334444'
const MOCK_PASSWORD = 'demo1234'

const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/app',
    element: <RequireAuth />,
    children: [
      { index: true, element: <h1>Dashboard</h1> },
      {
        element: (
          <RequireAuth role="CARRIER">
            <Outlet />
          </RequireAuth>
        ),
        children: [{ path: 'my-trips', element: <h1>My trips</h1> }],
      },
    ],
  },
]

async function logIn(phone: string, password: string) {
  await userEvent.type(screen.getByLabelText('Mobile number'), phone)
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('Login and route guards', () => {
  it('shows field errors on an empty submit', async () => {
    renderRoutes(routes, '/login')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a mobile number')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(screen.getByLabelText('Mobile number')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the server message for a wrong password', async () => {
    renderRoutes(routes, '/login')
    await logIn(CARRIER_PHONE, 'wrong-pass')
    expect(await screen.findByText(/do not match/i, {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('sends a signed-out visitor to login, then back to the page they wanted', async () => {
    const { router } = renderRoutes(routes, '/app/my-trips')
    await screen.findByRole('heading', { name: 'Log in' }, { timeout: 3000 })
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('?next=%2Fapp%2Fmy-trips')
    await logIn(CARRIER_PHONE, MOCK_PASSWORD)
    expect(
      await screen.findByRole('heading', { name: 'My trips' }, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('keeps a shipper out of carrier pages', async () => {
    const { router } = renderRoutes(routes, '/login?next=%2Fapp%2Fmy-trips')
    await logIn(SHIPPER_PHONE, MOCK_PASSWORD)
    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/app')
  })
})
