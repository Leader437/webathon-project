import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from '@/mocks/server'
import { resetMockDb } from '@/mocks/handlers'

// The app calls same-origin relative URLs (/api/...). Node's fetch needs absolute URLs,
// so resolve them against the jsdom origin. Wrapped after server.listen() so MSW still intercepts.
const ORIGIN = typeof window === 'undefined' ? 'http://localhost' : window.location.origin

beforeAll(() => {
  server.listen()
  const mswFetch = globalThis.fetch
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
    mswFetch(
      typeof input === 'string' && input.startsWith('/') ? new URL(input, ORIGIN) : input,
      init,
    )
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetMockDb()
})

afterAll(() => server.close())

// jsdom has no <dialog> methods.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}
