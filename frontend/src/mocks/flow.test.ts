// @vitest-environment node
// End-to-end booking lifecycle through the real API client against the mock contract.
// Guards the frontend's assumptions about API_CONTRACT.md (statuses, capacity, OTP).
import { describe, expect, it } from 'vitest'
import { ApiError, http } from '@/lib/http'
import type { SearchResult, Shipment, Trip, User } from '@/types/api'

const MOCK_PASSWORD = 'demo1234' // seeded mock accounts only
const login = (phone: string) =>
  http.post<{ user: User }>('/auth/login', { phone, password: MOCK_PASSWORD })
const LAHORE = 10
const KARACHI = 1

function dateIn(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
}

async function bookOnFirstTrip(weightKg: number) {
  const results = await http.get<SearchResult[]>('/search/trips', {
    query: {
      originCityId: LAHORE,
      destinationCityId: KARACHI,
      date: dateIn(2),
      weightKg,
      flexDays: 5,
      sort: 'price',
    },
  })
  expect(results.length).toBeGreaterThan(0)
  const { trip } = results[0]
  const shipment = await http.post<Shipment>('/shipments', {
    tripId: trip.id,
    pickupCityId: LAHORE,
    dropCityId: KARACHI,
    weightKg,
    goodsCategory: 'TEXTILES',
    goodsDescription: 'Cotton fabric cartons',
    pickupAddress: 'Shah Alam Market',
    dropAddress: 'Jodia Bazaar',
    receiverName: 'Bilal Ahmed',
    receiverPhone: '+923217654321',
  })
  return { trip, shipment }
}

describe('mock API booking lifecycle', () => {
  it('runs request → accept → pickup → check-in → deliver with OTP and photo', async () => {
    await login('+923003334444')
    const { trip, shipment } = await bookOnFirstTrip(800)
    expect(shipment.status).toBe('REQUESTED')
    expect(shipment.otpCode).toBeNull() // issued on accept

    await login('+923001112222')
    const accepted = await http.post<Shipment>(`/shipments/${shipment.id}/accept`)
    expect(accepted.status).toBe('ACCEPTED')
    expect(accepted.otpCode ?? null).toBeNull() // carriers never see the code
    const afterAccept = await http.get<Trip>(`/trips/${trip.id}`)
    expect(afterAccept.bookedKg).toBe(trip.bookedKg + 800)

    await login('+923003334444')
    const mine = await http.get<Shipment>(`/shipments/${shipment.id}`)
    expect(mine.otpCode).toMatch(/^\d{6}$/)
    const otp = mine.otpCode as string

    await login('+923001112222')

    await http.post(`/shipments/${shipment.id}/pickup`)
    await http.post(`/trips/${trip.id}/start`)
    await http.post(`/trips/${trip.id}/check-ins`, { cityId: 7 })

    const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' })
    const wrong = new FormData()
    wrong.append('otp', otp === '000000' ? '111111' : '000000')
    wrong.append('photo', photo, 'proof.jpg')
    await expect(http.post(`/shipments/${shipment.id}/deliver`, wrong)).rejects.toMatchObject({
      code: 'OTP_INCORRECT',
    })

    const right = new FormData()
    right.append('otp', otp)
    right.append('photo', photo, 'proof.jpg')
    const delivered = await http.post<Shipment>(`/shipments/${shipment.id}/deliver`, right)
    expect(delivered.status).toBe('DELIVERED')
    expect(delivered.hasDeliveryProof).toBe(true)
  })

  it('refuses to accept a booking larger than the free space', async () => {
    await login('+923003334444')
    const results = await http.get<SearchResult[]>('/search/trips', {
      query: {
        originCityId: LAHORE,
        destinationCityId: KARACHI,
        date: dateIn(2),
        weightKg: 100,
        flexDays: 5,
        sort: 'price',
      },
    })
    const trip = results[0].trip
    const free = trip.capacityKg - trip.bookedKg
    const create = (weightKg: number) =>
      http.post<Shipment>('/shipments', {
        tripId: trip.id,
        pickupCityId: LAHORE,
        dropCityId: KARACHI,
        weightKg,
        goodsCategory: 'GENERAL',
        goodsDescription: 'Boxes',
        pickupAddress: 'A',
        dropAddress: 'B',
        receiverName: 'R',
        receiverPhone: '+923217654321',
      })
    const a = await create(free)
    // One active request per shipper per trip, so a second shipper competes for the same space.
    await http.post('/auth/register', {
      fullName: 'Second Shipper',
      phone: '+923009998888',
      password: MOCK_PASSWORD,
      role: 'SHIPPER',
    })
    const b = await create(Math.min(500, free))

    await login('+923001112222')
    await http.post(`/shipments/${a.id}/accept`)
    const err = await http.post(`/shipments/${b.id}/accept`).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).code).toBe('CAPACITY_EXCEEDED')
  })

  it('rejects requests without a session as UNAUTHENTICATED', async () => {
    await expect(http.get('/auth/me')).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    })
  })
})
