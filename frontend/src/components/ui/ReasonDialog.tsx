import { useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TextAreaField } from './Field'
import { FormError, errorMessage } from './States'

/** Confirms a step the other side will feel, with a reason they will read. Mount it only while open. */
export function ReasonDialog({
  onClose,
  title,
  body,
  suggestions,
  required = false,
  confirmLabel,
  keepLabel,
  pending,
  error,
  onConfirm,
}: {
  onClose: () => void
  title: string
  body: ReactNode
  /** Common answers; a tap fills the box, which can still be edited. */
  suggestions: string[]
  required?: boolean
  confirmLabel: string
  keepLabel: string
  pending: boolean
  error: unknown
  onConfirm: (reason: string | undefined) => void
}) {
  const [reason, setReason] = useState('')
  const text = reason.trim()
  const valid = text.length === 0 ? !required : text.length >= 3
  return (
    <Dialog open onClose={onClose} title={title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onConfirm(text || undefined)
        }}
      >
        <p className="text-muted">{body}</p>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={reason === s}
              onClick={() => setReason(s)}
              className={`min-h-9 rounded-full border px-3 text-sm font-semibold transition-colors ${reason === s ? 'border-lacquer bg-lacquer-50 text-lacquer' : 'border-dust hover:border-ink/40'}`}
            >
              {s}
            </button>
          ))}
        </div>
        <TextAreaField
          label={required ? 'Reason' : 'Reason (optional)'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          rows={2}
        />
        {Boolean(error) && <FormError>{errorMessage(error)}</FormError>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {keepLabel}
          </Button>
          <Button type="submit" variant="danger" disabled={!valid} loading={pending}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
