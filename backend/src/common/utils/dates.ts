const KARACHI_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Karachi',
});
const KARACHI_MONTH = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
});

const KARACHI_TIME = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Karachi',
  hour: 'numeric',
  minute: '2-digit',
});

/** Clock time of an instant in Asia/Karachi, e.g. "3:45 PM". */
export const timeKarachi = (d: Date): string => KARACHI_TIME.format(d);

/** Today's date in Asia/Karachi as YYYY-MM-DD. */
export const todayKarachi = (): string => KARACHI_DATE.format(new Date());

/** YYYY-MM month of an instant in Asia/Karachi. */
export const monthKarachi = (d: Date): string =>
  KARACHI_MONTH.format(d).slice(0, 7);

/** A Postgres DATE (returned as UTC midnight) → YYYY-MM-DD. */
export const toDateString = (d: Date): string => d.toISOString().slice(0, 10);

/** YYYY-MM-DD → Date at UTC midnight (for @db.Date columns). */
export const fromDateString = (s: string): Date =>
  new Date(`${s}T00:00:00.000Z`);

export function addDays(dateStr: string, days: number): string {
  const d = fromDateString(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateString(d);
}

/** Last `n` months (YYYY-MM) ending with the current Karachi month, oldest first. */
export function lastMonthsKarachi(n: number): string[] {
  const [y, m] = monthKarachi(new Date()).split('-').map(Number);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}
