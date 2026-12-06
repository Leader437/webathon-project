import { useState } from 'react'
import { Button } from '@/components/ui/Button'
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
  const pending = action.isPending ? action.variables?.action : undefined

  const run = (a: ShipmentAction) =>
    action.mutate(
      { id: shipment.id, action: a },
      { onSuccess: () => toast.success(DONE[a]), onError: (e) => toast.error(errorMessage(e)) },
    )

  switch (shipment.status) {
    case 'REQUESTED':
      if (tripStatus !== 'OPEN') return null
      return (
        <div className="flex gap-2">
          <Button
            variant="danger"
            size="sm"
            onClick={() => run('reject')}
            loading={pending === 'reject'}
            disabled={action.isPending}
          >
            Reject
          </Button>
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
        <Button size="sm" onClick={() => run('pickup')} loading={pending === 'pickup'}>
          Mark picked up
        </Button>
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
