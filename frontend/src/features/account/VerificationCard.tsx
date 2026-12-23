import { useState } from 'react'
import { BadgeCheck, Clock3 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PhotoField } from '@/components/ui/PhotoField'
import { FormError, Panel, Skeleton, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatDay } from '@/lib/format'
import { useSubmitVerification, useVerification } from './api'

/** Carrier only: send CNIC and vehicle papers, then see where the review stands. */
export function VerificationCard() {
  const state = useVerification()
  const submit = useSubmitVerification()
  const toast = useToast()
  const [cnic, setCnic] = useState<Blob | null>(null)
  const [vehicle, setVehicle] = useState<Blob | null>(null)

  if (state.isPending)
    return (
      <Panel>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-3 h-16 w-full" />
      </Panel>
    )
  if (state.isError)
    return (
      <Panel>
        <h2 className="text-lg font-bold">Verified badge</h2>
        <p className="mt-1 mb-3 text-sm text-muted">{errorMessage(state.error)}</p>
        <Button variant="secondary" size="sm" onClick={() => void state.refetch()}>
          Try again
        </Button>
      </Panel>
    )

  const { verifiedAt, latest } = state.data
  if (verifiedAt)
    return (
      <Panel className="flex items-start gap-3">
        <BadgeCheck className="size-6 shrink-0 text-success" aria-hidden="true" />
        <div>
          <h2 className="font-bold">You are a verified carrier</h2>
          <p className="mt-0.5 text-sm text-muted">
            Checked on {formatDay(verifiedAt)}. Shippers see the badge on every trip you post.
          </p>
        </div>
      </Panel>
    )
  if (latest?.status === 'PENDING')
    return (
      <Panel className="flex items-start gap-3">
        <Clock3 className="size-6 shrink-0 text-marigold-ink" aria-hidden="true" />
        <div>
          <h2 className="font-bold">Your papers are being checked</h2>
          <p className="mt-0.5 text-sm text-muted">
            Sent on {formatDay(latest.createdAt)}. You get an alert when the check is done. You can
            keep posting trips meanwhile.
          </p>
        </div>
      </Panel>
    )

  const send = () => {
    if (!cnic || !vehicle) return
    submit.mutate(
      { cnic, vehicle },
      { onSuccess: () => toast.success('Papers sent. We will tell you when they are checked.') },
    )
  }
  return (
    <Panel>
      <h2 className="text-lg font-bold">Get the verified badge</h2>
      <p className="mt-1 text-sm text-muted">
        Shippers trust verified carriers with their goods first. Send a photo of your CNIC and your
        vehicle registration; both must be readable.
      </p>
      {latest?.status === 'REJECTED' && (
        <p className="mt-3 rounded-[var(--radius-control)] bg-chili-50 px-3 py-2 text-sm">
          <strong className="text-chili">Last time we could not verify you.</strong>{' '}
          {latest.reviewNote}
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <PhotoField label="CNIC (front)" value={cnic} onChange={setCnic} />
        <PhotoField label="Vehicle registration" value={vehicle} onChange={setVehicle} />
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {submit.isError && <FormError>{errorMessage(submit.error)}</FormError>}
        <Button
          className="self-start"
          disabled={!cnic || !vehicle}
          loading={submit.isPending}
          onClick={send}
        >
          Send for checking
        </Button>
        <p className="text-sm text-muted">
          Only WapsiLoad support sees these photos. If we cannot verify you, they are deleted; if we
          can, they are kept while your account is verified.
        </p>
      </div>
    </Panel>
  )
}
