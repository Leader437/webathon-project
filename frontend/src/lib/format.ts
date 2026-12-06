const rupees = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const kilos = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const shortDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Karachi',
})

/** 720000 paisa → "Rs 7,200" */
export function formatMoney(paisa: number): string {
  return `Rs ${rupees.format(Math.round(paisa / 100))}`
}

/** Rate per kg keeps one decimal when needed: 950 paisa → "Rs 9.5/kg" */
export function formatRatePerKg(paisa: number): string {
  const value = paisa / 100
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1)
  return `Rs ${text}/kg`
}

/** 3000 → "3,000 kg" */
export function formatKg(kg: number): string {
  return `${kilos.format(kg)} kg`
}

/** "2026-12-10" → "Thu 10 Dec" (calendar date, no timezone shift) */
export function formatTripDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return shortDate.format(new Date(Date.UTC(y, m - 1, d, 12)))
}

/** "03001234567" or "+923001234567" → "+923001234567"; returns null if not a Pakistani mobile. */
export function normalizePkPhone(input: string): string | null {
  const digits = input.replace(/[\s-]/g, '')
  const match = /^(?:\+92|0092|92|0)(3\d{9})$/.exec(digits)
  return match ? `+92${match[1]}` : null
}
