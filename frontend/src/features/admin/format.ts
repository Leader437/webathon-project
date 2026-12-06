const compact = new Intl.NumberFormat('en-PK', { notation: 'compact', maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Karachi',
})
const dayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const longDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Karachi',
})

/** 123456700 paisa → "Rs 1.2M"; small amounts stay exact. */
export function moneyCompact(paisa: number): string {
  const rupees = paisa / 100
  return Math.abs(rupees) < 10_000 ? `Rs ${whole.format(rupees)}` : `Rs ${compact.format(rupees)}`
}

export const num = (n: number) => whole.format(n)
export const numCompact = (n: number) =>
  Math.abs(n) < 10_000 ? whole.format(n) : compact.format(n)

/** "2026-12-06" → "6 Dec" */
export const shortDay = (isoDate: string) => dayMonth.format(new Date(`${isoDate}T12:00:00Z`))

/** ISO instant → "6 Dec, 14:05" (Karachi time) */
export const when = (iso: string) => dateTime.format(new Date(iso))

/** ISO instant → "6 Dec 2026" */
export const onDay = (iso: string) => longDate.format(new Date(iso))

/** "3 min ago", "5 h ago", "2 d ago" */
export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`
  if (s < 30 * 86_400) return `${Math.floor(s / 86_400)} d ago`
  return onDay(iso)
}

/** Percentage change vs the previous period; null when there is nothing to compare against. */
export function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return Math.round(((current - previous) / previous) * 100)
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?'

/** "+923001234567" → "0300 1234567" (how people read Pakistani numbers) */
export const phoneLocal = (e164: string) =>
  e164.startsWith('+92') ? `0${e164.slice(3, 6)} ${e164.slice(6)}` : e164
