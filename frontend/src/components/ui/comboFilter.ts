export interface ComboOption {
  value: string
  label: string
  /** Secondary text (e.g. the province); also matched when filtering. */
  hint?: string
}

export const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** Label matches first (prefix before substring), then hint-only matches. */
export function filterOptions(options: ComboOption[], query: string): ComboOption[] {
  const q = fold(query)
  if (!q) return options
  const scored: { o: ComboOption; score: number; i: number }[] = []
  options.forEach((o, i) => {
    const label = fold(o.label)
    const words = label.split(/[\s-]+/)
    let score = -1
    if (label.startsWith(q)) score = 0
    else if (words.some((w) => w.startsWith(q))) score = 1
    else if (label.includes(q)) score = 2
    else if (o.hint && fold(o.hint).includes(q)) score = 3
    if (score >= 0) scored.push({ o, score, i })
  })
  return scored.sort((a, b) => a.score - b.score || a.i - b.i).map((x) => x.o)
}
