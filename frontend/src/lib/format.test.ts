import { describe, expect, it } from 'vitest'
import { formatKg, formatMoney, formatRatePerKg, formatTripDate, normalizePkPhone } from './format'

describe('format', () => {
  it('formats paisa as whole rupees', () => {
    expect(formatMoney(720000)).toBe('Rs 7,200')
  })

  it('formats rate per kg with one decimal only when needed', () => {
    expect(formatRatePerKg(900)).toBe('Rs 9/kg')
    expect(formatRatePerKg(950)).toBe('Rs 9.5/kg')
  })

  it('formats weight with thousands separators', () => {
    expect(formatKg(3000)).toBe('3,000 kg')
  })

  it('formats a trip date without shifting the day', () => {
    expect(formatTripDate('2026-12-10')).toBe('Thu 10 Dec')
  })

  it('normalises Pakistani mobile numbers', () => {
    expect(normalizePkPhone('0300 1234567')).toBe('+923001234567')
    expect(normalizePkPhone('+923001234567')).toBe('+923001234567')
    expect(normalizePkPhone('0423001234')).toBeNull()
  })
})
