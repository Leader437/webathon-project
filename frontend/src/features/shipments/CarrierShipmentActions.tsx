import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ReasonDialog } from '@/components/ui/ReasonDialog'
import { useToast } from '@/components/ui/Toast'
import { errorMessage } from '@/components/ui/States'
import type { Shipment } from '@/types/api'
import { useShipmentAction, type ShipmentAction } from './api'
import { DeliverDialog } from './DeliverDialog'
import { LockTag } from './LockNotice'

const DONE: Record<ShipmentAction, string> = {
  accept: 'Booking accepted',
  reject: 'Request rejected',
  cancel: 'Booking cancelled',
  pickup: 'Marked as picked up',
  'in-transit': 'Marked as in transit',
}

/** Next-step buttons for the carrier on one shipment. */
export function CarrierShipmentActions({
  shipment,
  tripStatus,
}: {
  shipment: Shipment
  tripStatus: string
}) {
  const action = useShipmentAction()
  const toast = useToast()
  const [delivering, setDelivering] = useState(false)
  const [refusing, setRefusing] = useState<'reject' | 'cancel' | null>(null)
  const pending = action.isPending ? action.variables?.action : undefined

  const run = (a: ShipmentAction, reason?: string) =>
    action.mutate(
      { id: shipment.id, action: a, reason },
      {
        onSuccess: () => {
          toast.success(DONE[a])
          setRefusing(null)
        },
        // The dialog shows its own error.
        onError: (e) => !refusing && toast.error(errorMessage(e)),
      },
    )
  const openRefusal = (kind: 'reject' | 'cancel') => {
    action.reset()
    setRefusing(kind)
  }
  const who = shipment.shipper.businessName ?? shipment.shipper.fullName

  switch (shipment.status) {
    case 'REQUESTED':
      if (tripStatus !== 'OPEN') return null
      return (
        <div className="flex gap-2">
          <Button
            variant="danger"
            size="sm"
            onClick={() => openRefusal('reject')}
            disabled={action.isPending}
          >
            Reject
          </Button>
          {refusing === 'reject' && (
            <ReasonDialog
              title="Reject this request?"
              body={`${who} is told at once and can look for another truck.`}
              suggestions={[
                'The truck is full',
                'I cannot carry these goods',
                'Pickup is too far from my route',
              ]}
              confirmLabel="Reject request"
              keepLabel="Keep it"
              pending={action.isPending}
              error={action.error}
              onClose={() => setRefusing(null)}
              onConfirm={(reason) => run('reject', reason)}
            />
          )}
          <Button
            size="sm"
            onClick={() => run('accept')}
            loading={pending === 'accept'}
            disabled={action.isPending}
          >
            Accept
          </Button>
        </div>
      )
    case 'ACCEPTED':
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="danger" size="sm" onClick={() => openRefusal('cancel')}>
            Cancel booking
          </Button>
          <Button size="sm" onClick={() => run('pickup')} loading={pending === 'pickup'}>
            Mark picked up
          </Button>
          {refusing === 'cancel' && (
            <ReasonDialog
              title="Cancel this booking?"
              body={
                shipment.bookedByCarrier
                  ? 'The space opens up again and the tracking link stops. Tell your customer yourself.'
                  : `You already accepted this load. ${who} is told your reason, and the space opens up again.`
              }
              suggestions={[
                'The truck broke down',
                'Goods were not ready',
                'The customer asked to cancel',
              ]}
              required
              confirmLabel="Cancel booking"
              keepLabel="Keep booking"
              pending={action.isPending}
              error={action.error}
              onClose={() => setRefusing(null)}
              onConfirm={(reason) => run('cancel', reason)}
            />
          )}
        </div>
      )
    case 'PICKED_UP':
    case 'IN_TRANSIT':
      return (
        <div className="flex flex-wrap items-center gap-2">
          {shipment.status === 'PICKED_UP' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => run('in-transit')}
              loading={pending === 'in-transit'}
            >
              Mark in transit
            </Button>
          )}
          <Button variant="cargo" size="sm" onClick={() => setDelivering(true)}>
            Confirm delivery
          </Button>
          <LockTag until={shipment.deliveryLockedUntil} />
          {delivering && (
            <DeliverDialog shipment={shipment} open onClose={() => setDelivering(false)} />
          )}
        </div>
      )
    default:
      return null
  }
}
