import { useEffect, useState } from 'react'

/** Seconds left until `untilIso`, ticking every second; 0 once passed or when null. */
export function useCountdown(untilIso: string | null | undefined): number {
  const target = untilIso ? new Date(untilIso).getTime() : 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [target])
  return target ? Math.max(0, (target - now) / 1000) : 0
}
