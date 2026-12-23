import { useState } from 'react'
import { Stars } from '@/components/domain/Trust'
import { Button } from '@/components/ui/Button'
import { TextAreaField } from '@/components/ui/Field'
import { StarInput } from '@/components/ui/StarInput'
import { FormError, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import type { Shipment } from '@/types/api'
import { useReview } from './api'

/** After delivery, each side rates the other once. */
export function ReviewPanel({ s, otherName }: { s: Shipment; otherName: string }) {
  const review = useReview()
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  if (s.myReview)
    return (
      <Panel>
        <h2 className="text-lg font-bold">Your review of {otherName}</h2>
        <p className="mt-2">
          <Stars value={s.myReview.rating} />
        </p>
        {s.myReview.comment && <p className="mt-1.5 break-words">{s.myReview.comment}</p>}
      </Panel>
    )
  if (!s.canReview) return null

  const text = comment.trim()
  return (
    <Panel>
      <h2 className="text-lg font-bold">How was {otherName}?</h2>
      <p className="mt-1 text-sm text-muted">
        Your name and review show on their profile. It cannot be changed later.
      </p>
      <form
        className="mt-3 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          review.mutate(
            { id: s.id, rating, comment: text || undefined },
            { onSuccess: () => toast.success('Review posted') },
          )
        }}
      >
        <StarInput label="Your rating" value={rating} onChange={setRating} />
        <TextAreaField
          label="What should others know? (optional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          rows={2}
        />
        {review.isError && <FormError>{errorMessage(review.error)}</FormError>}
        <Button
          type="submit"
          className="self-start"
          disabled={rating === 0 || text.length === 1}
          loading={review.isPending}
        >
          Post review
        </Button>
      </form>
    </Panel>
  )
}
