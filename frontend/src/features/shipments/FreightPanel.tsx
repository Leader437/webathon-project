import { Banknote, CircleCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatDay, formatMoney } from '@/lib/format'
import type { Shipment } from '@/types/api'
import { useFreightReceived } from './api'

const PAYABLE = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED']

/** Who still owes whom: freight is paid straight to the carrier, so this is only a shared record. */
export function FreightPanel({ s, isShipper }: { s: Shipment; isShipper: boolean }) {
  const mark = useFreightReceived()
  const toast = useToast()
  if (!PAYABLE.includes(s.status)) return null
  const paid = s.freightPaidAt
  const amount = formatMoney(s.pricing.freightPaisa)
  const payer = s.bookedByCarrier ? s.shipper.fullName : 'the shipper'

  const set = (received: boolean) =>
    mark.mutate(
      { id: s.id, received },
      {
        onSuccess: () => toast.success(received ? 'Freight marked as received' : 'Mark removed'),
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <Panel>
      <div className="flex items-start gap-3">
        {paid ? (
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <Banknote className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
        )}
        <div>
          <h2 className="font-bold">
            {paid ? 'Freight paid' : isShipper ? 'Freight to pay' : 'Freight to collect'}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {paid
              ? `${isShipper ? 'The carrier' : 'You'} confirmed ${amount} on ${formatDay(paid)}.`
              : isShipper
                ? `Pay ${amount} to the carrier directly. It shows as paid here when they confirm it.`
                : `Collect ${amount} from ${payer}, then mark it here so both of you have a record.`}
          </p>
        </div>
      </div>
      {!isShipper && (
        <Button
          variant={paid ? 'ghost' : 'secondary'}
          size="sm"
          className="mt-3"
          loading={mark.isPending}
          onClick={() => set(!paid)}
        >
          {paid ? 'Undo' : 'Mark freight as received'}
        </Button>
      )}
    </Panel>
  )
}
