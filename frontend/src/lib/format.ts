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

/** Clock time in Pakistan, e.g. "3:45 PM". */
export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  })
}

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function formatAgo(iso: string, now = Date.now()): string {
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

/** 1805 → "30:05" (mm:ss). */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
