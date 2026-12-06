import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { OtpInput } from '@/components/domain/OtpInput'
import { useToast } from '@/components/ui/Toast'
import { ApiError } from '@/lib/http'
import { compressImage } from '@/lib/image'
import { qk } from '@/lib/queryKeys'
import { useCountdown } from '@/lib/useCountdown'
import type { Shipment } from '@/types/api'
import { useDeliver } from './api'
import { LockNotice } from './LockNotice'

export function DeliverDialog({
  shipment,
  open,
  onClose,
}: {
  shipment: Shipment
  open: boolean
  onClose: () => void
}) {
  const deliver = useDeliver()
  const toast = useToast()
  const [otp, setOtp] = useState('')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const qc = useQueryClient()
  const [lockedUntil, setLockedUntil] = useState(shipment.deliveryLockedUntil)
  const locked = useCountdown(lockedUntil) > 0

  // Rendered only while open (see CarrierShipmentActions), so state resets on every open.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setProcessing(true)
    try {
      const blob = await compressImage(file)
      setPhoto(blob)
      setPreview(URL.createObjectURL(blob))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setProcessing(false)
    }
  }

  const submit = () => {
    if (otp.length !== 6) return setError('Enter the 6-digit delivery code from the receiver.')
    if (!photo) return setError('Take a photo of the delivered goods.')
    setError(null)
    deliver.mutate(
      { id: shipment.id, otp, photo },
      {
        onSuccess: () => {
          toast.success('Delivery confirmed')
          onClose()
        },
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'OTP_LOCKED') {
            const until = e.details?.lockedUntil
            setLockedUntil(typeof until === 'string' ? until : null)
            setError(typeof until === 'string' ? null : e.message)
            setOtp('')
            void qc.invalidateQueries({ queryKey: qk.shipments })
            return
          }
          setError(e instanceof ApiError ? e.message : 'Could not confirm delivery. Try again.')
        },
      },
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Confirm delivery · ${shipment.referenceCode}`}>
      <div className="flex flex-col gap-5">
        <LockNotice until={lockedUntil}>
          <p className="mt-2 text-sm">
            Ask {shipment.receiverName} to check the code with the shipper. The shipper has been
            alerted and can issue a new code, which unlocks delivery at once.
          </p>
        </LockNotice>
        <div className="flex flex-col gap-2">
          <p id="otp-label" className="text-sm font-semibold">
            Delivery code from {shipment.receiverName}
          </p>
          <OtpInput
            value={otp}
            onChange={setOtp}
            labelId="otp-label"
            invalid={deliver.error instanceof ApiError && deliver.error.code === 'OTP_INCORRECT'}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Photo of the delivered goods</p>
          {preview ? (
            <img
              src={preview}
              alt="Delivery photo preview"
              className="max-h-56 w-full rounded-[var(--radius-control)] object-cover"
            />
          ) : null}
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] border border-dust bg-sheet px-4 font-semibold hover:border-ink/40 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cobalt">
            <Camera className="size-5" aria-hidden="true" />
            {processing ? 'Preparing photo…' : photo ? 'Retake photo' : 'Take photo'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
        </div>
        {error && (
          <p
            className="rounded-[var(--radius-control)] bg-chili-50 px-3 py-2 text-sm text-chili"
            role="alert"
          >
            {error}
          </p>
        )}
        <Button
          size="lg"
          onClick={submit}
          loading={deliver.isPending}
          disabled={processing || locked}
        >
          Confirm delivery
        </Button>
      </div>
    </Dialog>
  )
}
