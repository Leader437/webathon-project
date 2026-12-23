import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, FileText, KeyRound, LifeBuoy, MessageCircle, Repeat } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ReasonDialog } from '@/components/ui/ReasonDialog'
import { ErrorState, ListSkeleton, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ContactLinks } from '@/components/domain/ContactLinks'
import { PriceBreakdown } from '@/components/domain/PriceBreakdown'
import { RouteLine } from '@/components/domain/RouteLine'
import { ShipmentStatusPill } from '@/components/domain/StatusPill'
import { PersonLine } from '@/components/domain/Trust'
import { useMe } from '@/features/auth/api'
import { formatKg, formatMoney, formatTripDate, phoneLocal } from '@/lib/format'
import {
  ACTIVE_SHIPMENT,
  goodsCategoryLabel,
  shipmentStatusLabel,
  truckTypeShort,
} from '@/lib/labels'
import { todayPk } from '@/lib/validation'
import type { Shipment, ShipmentStatus } from '@/types/api'
import { proofUrl, useRegenerateOtp, useShipment, useShipmentAction } from './api'
import { CarrierShipmentActions } from './CarrierShipmentActions'
import { FreightPanel } from './FreightPanel'
import { LiveCheckIns } from './LiveCheckIns'
import { LockNotice } from './LockNotice'
import { ReviewPanel } from './ReviewPanel'

const FLOW: { status: ShipmentStatus; at: (s: Shipment) => string | null }[] = [
  { status: 'REQUESTED', at: (s) => s.createdAt },
  { status: 'ACCEPTED', at: (s) => s.acceptedAt },
  { status: 'PICKED_UP', at: (s) => s.pickedUpAt },
  { status: 'IN_TRANSIT', at: (s) => s.inTransitAt },
  { status: 'DELIVERED', at: (s) => s.deliveredAt },
]

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  })

function Timeline({ s }: { s: Shipment }) {
  const closed = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(s.status)
  return (
    <ol className="flex flex-col gap-3" aria-label="Shipment progress">
      {FLOW.map((step) => {
        const at = step.at(s)
        return (
          <li key={step.status} className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={`size-3 rounded-full ${at ? 'bg-lacquer' : 'border-2 border-dust bg-sheet'}`}
            />
            <span className={`flex-1 ${at ? 'font-semibold' : 'text-muted'}`}>
              {shipmentStatusLabel[step.status]}
            </span>
            {at && (
              <time className="figures text-sm text-muted" dateTime={at}>
                {time(at)}
              </time>
            )}
          </li>
        )
      })}
      {closed && (
        <li className="flex items-center gap-3 text-chili">
          <span aria-hidden="true" className="size-3 rounded-full bg-chili" />
          <span className="flex-1 font-semibold">
            {shipmentStatusLabel[s.status]}
            {s.statusReason && <span className="font-normal"> · {s.statusReason}</span>}
          </span>
          {s.closedAt && (
            <time className="figures text-sm" dateTime={s.closedAt}>
              {time(s.closedAt)}
            </time>
          )}
        </li>
      )}
    </ol>
  )
}

function NewCodeButton({ s }: { s: Shipment }) {
  const regen = useRegenerateOtp()
  const toast = useToast()
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={<KeyRound className="size-4" />}
      loading={regen.isPending}
      onClick={() =>
        regen.mutate(s.id, {
          onSuccess: () => toast.success('New delivery code issued. Send it to your receiver.'),
          onError: (e) => toast.error(errorMessage(e)),
        })
      }
    >
      Issue a new code
    </Button>
  )
}

function ShareCard({ s, asCarrier = false }: { s: Shipment; asCarrier?: boolean }) {
  const toast = useToast()
  const link = s.trackingToken ? `${window.location.origin}/track/${s.trackingToken}` : null
  const message = link
    ? `Your WapsiLoad shipment ${s.referenceCode} is on the way. Track it: ${link} — Give this delivery code to the driver only when the goods arrive: ${s.otpCode}`
    : ''
  const copy = async (value: string, done: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(done)
    } catch {
      toast.error('Could not copy. Select and copy it manually.')
    }
  }
  if (!s.otpCode || !link) return null
  return (
    <Panel className="border-marigold bg-marigold-50">
      <h2 className="text-lg font-bold">Delivery code</h2>
      <p className="mt-1 text-sm text-muted">
        {asCarrier
          ? `You booked this for ${s.shipper.fullName}. Send the code and tracking link to them or to ${s.receiverName}; the receiver gives the code to the driver when the goods arrive.`
          : `Send this to ${s.receiverName}. The driver needs it to confirm delivery. Don't give it to the driver yourself.`}
      </p>
      <p
        className="figures my-4 text-4xl tracking-[0.3em]"
        aria-label={`Delivery code ${s.otpCode.split('').join(' ')}`}
      >
        {s.otpCode}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy className="size-4" />}
          onClick={() => void copy(link, 'Tracking link copied')}
        >
          Copy tracking link
        </Button>
        <a
          href={`https://wa.me/${s.receiverPhone.replace('+', '')}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] bg-lacquer px-3 text-sm font-semibold text-white hover:bg-night-3"
        >
          <MessageCircle className="size-4" aria-hidden="true" />{' '}
          {asCarrier ? 'WhatsApp receiver' : 'Send on WhatsApp'}
        </a>
        {asCarrier && s.shipper.phone && (
          <a
            href={`https://wa.me/${s.shipper.phone.replace('+', '')}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] border border-lacquer px-3 text-sm font-semibold text-lacquer hover:bg-lacquer-50"
          >
            <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp customer
          </a>
        )}
        {/* While locked, the alert above carries this button. */}
        {!asCarrier && !s.deliveryLockedUntil && <NewCodeButton s={s} />}
      </div>
    </Panel>
  )
}

export function ShipmentDetailPage() {
  const { id = '' } = useParams()
  const { data: me } = useMe()
  const shipment = useShipment(id)
  const action = useShipmentAction()
  const toast = useToast()
  const [cancelling, setCancelling] = useState(false)

  if (shipment.isPending) return <ListSkeleton rows={2} />
  if (shipment.isError)
    return <ErrorState error={shipment.error} onRetry={() => void shipment.refetch()} />
  const s = shipment.data
  const isShipper = me?.role === 'SHIPPER'
  const other = isShipper ? s.carrier : s.shipper
  const otherName = other.businessName ?? other.fullName
  const closed = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(s.status)
  const again = `/app/search?from=${s.pickupStop.city.id}&to=${s.dropStop.city.id}&kg=${s.weightKg}&date=${todayPk()}&flex=5&again=${s.id}`

  return (
    <>
      <header className="mb-6 flex flex-col gap-3">
        <Link
          to={isShipper ? '/app/shipments' : `/app/my-trips/${s.trip.id}`}
          className="text-sm font-semibold text-cobalt"
        >
          {isShipper ? 'Your shipments' : 'Back to trip'}
        </Link>
        <h1 className="font-display text-2xl md:text-4xl">
          {s.pickupStop.city.name} — {s.dropStop.city.name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ShipmentStatusPill status={s.status} />
          <span className="figures text-muted">
            {s.referenceCode} · {formatKg(s.weightKg)} · departs{' '}
            {formatTripDate(s.trip.departureDate)}
          </span>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="flex flex-col gap-6">
          {isShipper ? (
            <LockNotice until={s.deliveryLockedUntil} title="Alert: 5 wrong delivery codes entered">
              <p className="mt-2 text-sm">
                Check that {s.receiverName} has the right code. If it may have leaked, issue a new
                one: the old code stops working and delivery unlocks at once.
              </p>
              <div className="mt-3">
                <NewCodeButton s={s} />
              </div>
            </LockNotice>
          ) : (
            <LockNotice until={s.deliveryLockedUntil} />
          )}
          <ReviewPanel s={s} otherName={otherName} />
          {isShipper && <ShareCard s={s} />}
          {!isShipper && s.bookedByCarrier && <ShareCard s={s} asCarrier />}
          {!isShipper && ACTIVE_SHIPMENT.includes(s.status) && (
            <Panel className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">Next step</p>
              <CarrierShipmentActions shipment={s} tripStatus={s.trip.status} />
            </Panel>
          )}
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Progress</h2>
            <Timeline s={s} />
          </Panel>
          <LiveCheckIns s={s} />
          {s.hasDeliveryProof && (
            <Panel>
              <h2 className="mb-3 text-lg font-bold">Proof of delivery</h2>
              <img
                src={proofUrl(s.id)}
                alt={`Photo of goods delivered for ${s.referenceCode}`}
                className="max-h-80 w-full rounded-[var(--radius-control)] object-cover"
              />
            </Panel>
          )}
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Goods and addresses</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted">Goods</dt>
                <dd>
                  {goodsCategoryLabel[s.goodsCategory]}: {s.goodsDescription}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Receiver</dt>
                <dd>
                  {s.receiverName} · <span className="figures">{phoneLocal(s.receiverPhone)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Pickup in {s.pickupStop.city.name}</dt>
                <dd>{s.pickupAddress}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Drop-off in {s.dropStop.city.name}</dt>
                <dd>{s.dropAddress}</dd>
              </div>
              {s.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-sm text-muted">Notes</dt>
                  <dd>{s.notes}</dd>
                </div>
              )}
            </dl>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel>
            <h2 className="mb-2 text-lg font-bold">{isShipper ? 'Price' : 'Earnings'}</h2>
            {isShipper ? (
              <PriceBreakdown
                weightKg={s.weightKg}
                ratePerKgPaisa={s.pricing.ratePerKgPaisa}
                freightPaisa={s.pricing.freightPaisa}
                fullTruckEstimatePaisa={s.pricing.fullTruckEstimatePaisa}
                savingPaisa={s.pricing.savingPaisa}
                distanceKm={s.pricing.distanceKm}
              />
            ) : (
              <dl className="figures flex flex-col divide-y divide-dust">
                <div className="flex justify-between py-2">
                  <dt className="font-sans">Freight</dt>
                  <dd>{formatMoney(s.pricing.freightPaisa)}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="font-sans">Platform fee ({s.pricing.commissionBps / 100}%)</dt>
                  <dd>−{formatMoney(s.pricing.commissionPaisa)}</dd>
                </div>
                <div className="flex justify-between py-2 text-lacquer">
                  <dt className="font-sans font-semibold">You earn</dt>
                  <dd className="text-xl">{formatMoney(s.pricing.carrierPayoutPaisa)}</dd>
                </div>
              </dl>
            )}
          </Panel>
          <FreightPanel s={s} isShipper={isShipper} />
          <Panel>
            <h2 className="mb-3 text-lg font-bold">
              {isShipper ? 'Carrier' : s.bookedByCarrier ? 'Your customer' : 'Shipper'}
            </h2>
            <PersonLine id={other.id} name={otherName} trust={other} />
            {other.businessName && <p className="mt-0.5 text-sm text-muted">{other.fullName}</p>}
            {other.phone ? (
              <ContactLinks
                className="mt-3"
                phone={other.phone}
                message={`Salam, about WapsiLoad shipment ${s.referenceCode} (${s.pickupStop.city.name} to ${s.dropStop.city.name}).`}
              />
            ) : (
              <p className="mt-2 text-sm text-muted">
                The phone number is shared once the booking is accepted.
              </p>
            )}
            <p className="mt-3 text-sm text-muted">
              {truckTypeShort[s.trip.truckType]} · {s.trip.truckRegNo}
            </p>
          </Panel>
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Route</h2>
            <RouteLine
              stops={s.trip.stops.map((st) => ({
                key: st.id,
                city: st.city,
                inSegment: st.seq >= s.pickupStop.seq && st.seq <= s.dropStop.seq,
                isPickup: st.id === s.pickupStop.id,
                isDrop: st.id === s.dropStop.id,
              }))}
            />
          </Panel>
          <div className="flex flex-col gap-2">
            {s.acceptedAt && !closed && (
              <ButtonLink variant="secondary" to={`/app/shipments/${s.id}/bilty`}>
                <FileText className="size-4" aria-hidden="true" /> Bilty to print
              </ButtonLink>
            )}
            {isShipper && (closed || s.status === 'DELIVERED') && (
              <ButtonLink variant={closed ? 'primary' : 'secondary'} to={again}>
                <Repeat className="size-4" aria-hidden="true" />
                {closed ? 'Find another truck' : 'Send this again'}
              </ButtonLink>
            )}
            <ButtonLink variant="ghost" to={`/app/support?shipment=${s.id}`}>
              <LifeBuoy className="size-4" aria-hidden="true" /> Report a problem
            </ButtonLink>
            {isShipper && ['REQUESTED', 'ACCEPTED'].includes(s.status) && (
              <Button
                variant="danger"
                onClick={() => {
                  action.reset()
                  setCancelling(true)
                }}
              >
                Cancel booking
              </Button>
            )}
          </div>
          {cancelling && (
            <ReasonDialog
              title="Cancel this booking?"
              body={
                s.status === 'ACCEPTED'
                  ? `${otherName} kept this space for you and is told at once.`
                  : `${otherName} has not answered yet. The request is withdrawn.`
              }
              suggestions={[
                'I found another truck',
                'The goods are not ready',
                'I do not need to send them now',
              ]}
              confirmLabel="Cancel booking"
              keepLabel="Keep booking"
              pending={action.isPending}
              error={action.error}
              onClose={() => setCancelling(false)}
              onConfirm={(reason) =>
                action.mutate(
                  { id: s.id, action: 'cancel', reason },
                  {
                    onSuccess: () => {
                      toast.success('Booking cancelled')
                      setCancelling(false)
                    },
                  },
                )
              }
            />
          )}
        </div>
      </div>
    </>
  )
}
