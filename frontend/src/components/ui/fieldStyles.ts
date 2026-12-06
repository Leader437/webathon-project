/** Shared input styling for text fields and the combobox. */
export const control =
  'w-full rounded-[var(--radius-control)] border bg-sheet px-3 text-base text-ink placeholder:text-muted/70 transition-colors focus:outline-2 focus:outline-cobalt focus:outline-offset-0 disabled:bg-limewash'

export function borderFor(error?: string) {
  return error ? 'border-chili' : 'border-dust hover:border-ink/40'
}
