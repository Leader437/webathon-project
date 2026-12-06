import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadBar } from './LoadBar'

describe('LoadBar', () => {
  it('exposes the load as an accessible meter', () => {
    render(<LoadBar capacityKg={5000} bookedKg={4200} pendingKg={800} />)
    const meter = screen.getByRole('meter', { name: 'Truck load' })
    expect(meter).toHaveAttribute('aria-valuenow', '4200')
    expect(meter).toHaveAttribute('aria-valuemax', '5000')
    expect(meter.getAttribute('aria-valuetext')).toMatch(/4,200 kg booked of 5,000 kg, 800 kg free/)
  })

  it('never reports negative free space when overbooked', () => {
    render(<LoadBar capacityKg={1000} bookedKg={1200} />)
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toMatch(/0 kg free/)
  })
})
