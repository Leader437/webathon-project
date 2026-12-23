import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, Pencil, Phone, Repeat, UserPlus } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Combobox } from '@/components/ui/Combobox'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { EmptyState, ErrorState, ListSkeleton, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { LoadBar } from '@/components/domain/LoadBar'
import { ShipmentStatusPill, TripStatusPill } from '@/components/domain/StatusPill'
import { PersonLine } from '@/components/domain/Trust'
import { useCities } from '@/features/cities/api'
import { cityOptions } from '@/features/cities/options'
import { CarrierShipmentActions } from '@/features/shipments/CarrierShipmentActions'
import {
  formatKg,
  formatMoney,
  formatRatePerKg,
  formatTripDate,
  phoneLocal,
} from '@/lib/format'
import { goodsCategoryLabel, truckTypeShort } from '@/lib/labels'
import type { Shipment, Trip } from '@/types/api'
import { useCheckIns, useCreateCheckIn, useTrip, useTripAction, useTripShipments } from './api'

function ShipmentCard({ s, trip }: { s: Shipment; trip: Trip }) {
  return (
    <li className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PersonLine
              id={s.shipper.id}
              name={s.shipper.businessName ?? s.shipper.fullName}
              trust={s.shipper}
            />
            {s.bookedByCarrier && (
              <span className="rounded-full bg-marigold-50 px-2 py-0.5 text-xs font-semibold text-ink">
                Your customer
              </span>
            )}
          </div>
          <p className="figures text-sm text-muted">
            {s.referenceCode} · {s.pickupStop.city.name} to {s.dropStop.city.name}
          </p>
        </div>
        <ShipmentStatusPill status={s.status} />
      </div>
      <p className="text-sm">
        <span className="figures">{formatKg(s.weightKg)}</span> of{' '}
        {goodsCategoryLabel[s.goodsCategory].toLowerCase()}: {s.goodsDescription}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="figures text-sm">
          You earn <span className="text-lacquer">{formatMoney(s.pricing.carrierPayoutPaisa)}</span>
          <span className="text-muted"> (after {s.pricing.commissionBps / 100}% fee)</span>
          {s.freightPaidAt && <span className="text-lacquer"> · freight received</span>}
        </p>
        <CarrierShipmentActions shipment={s} tripStatus={trip.status} />
      </div>
      {s.shipper.phone && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-dust pt-3 text-sm text-muted">
          <a
            href={`tel:${s.shipper.phone}`}
            className="inline-flex items-center gap-1 font-semibold text-cobalt"
          >
            <Phone className="size-4" aria-hidden="true" /> {phoneLocal(s.shipper.phone)}
          </a>
          <span>Pickup: {s.pickupAddress}</span>
          <Link
            to={`/app/shipments/${s.id}`}
            className="font-semibold text-cobalt underline underline-offset-4"
          >
            Details
          </Link>
        </p>
      )}
    </li>
  )
}

function CheckInPanel({ trip }: { trip: Trip }) {
  const cities = useCities()
  const checkIns = useCheckIns(trip.id)
  const create = useCreateCheckIn(trip.id)
  const toast = useToast()
  const [cityId, setCityId] = useState<number>(trip.stops[0]?.city.id ?? 0)
  const [note, setNote] = useState('')
  const stopIds = new Set(trip.stops.map((s) => s.city.id))

  const submit = () =>
    create.mutate(
      { cityId, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success('Checked in')
          setNote('')
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <Panel>
      <h2 className="mb-1 text-lg font-bold">Check in</h2>
      <p className="mb-4 text-sm text-muted">Tell shippers and receivers where the truck is now.</p>
      <div className="flex flex-col gap-3">
        <Combobox
          label="Current city"
          placeholder="Type a city"
          value={cityId}
          onChange={(v) => setCityId(Number(v))}
          options={[
            ...trip.stops.map((s) => ({
              value: String(s.city.id),
              label: s.city.name,
              hint: 'On route',
            })),
            ...cityOptions(cities.data).filter((o) => !stopIds.has(Number(o.value))),
          ]}
        />
        <TextField
          label="Note (optional)"
          maxLength={280}
          placeholder="Crossed Sukkur bypass, on time"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button icon={<MapPin className="size-4" />} onClick={submit} loading={create.isPending}>
          Check in here
        </Button>
      </div>
      {checkIns.data && checkIns.data.length > 0 && (
        <ol className="mt-5 flex flex-col gap-2 border-t border-dust pt-4">
          {checkIns.data.map((c) => (
            <li key={c.id} className="flex justify-between gap-3 text-sm">
              <span>
                <span className="font-semibold">{c.city.name}</span>
                {c.note && <span className="text-muted"> · {c.note}</span>}
              </span>
              <time className="figures shrink-0 text-muted" dateTime={c.createdAt}>
                {new Date(c.createdAt).toLocaleTimeString('en-PK', {
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Asia/Karachi',
                })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

export function ManageTripPage() {
  const { id = '' } = useParams()
  const trip = useTrip(id, { live: true })
  const shipments = useTripShipments(id)
  const tripAction = useTripAction(id)
  const toast = useToast()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')

  if (trip.isPending) return <ListSkeleton rows={2} />
  if (trip.isError) return <ErrorState error={trip.error} onRetry={() => void trip.refetch()} />
  const t = trip.data
  const all = shipments.data ?? []
  const requests = all.filter((s) => s.status === 'REQUESTED')
  const booked = all.filter((s) =>
    ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s.status),
  )

  const act = (action: 'start' | 'complete') =>
    tripAction.mutate(
      { action },
      {
        onSuccess: () => toast.success(action === 'start' ? 'Trip started' : 'Trip completed'),
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <>
      <header className="mb-6 flex flex-col gap-3">
        <Link to="/app/my-trips" className="text-sm font-semibold text-cobalt">
          Your trips
        </Link>
        <h1 className="font-display text-2xl md:text-4xl">
          {t.stops.map((s) => s.city.name).join(' — ')}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <TripStatusPill status={t.status} />
          <span className="figures text-muted">
            {formatTripDate(t.departureDate)} · {truckTypeShort[t.truckType]} · {t.truckRegNo} ·{' '}
            {formatRatePerKg(t.ratePerKgPaisa)}
          </span>
        </div>
      </header>

      <Panel className="mb-6">
        <LoadBar
          capacityKg={t.capacityKg}
          bookedKg={t.bookedKg}
          pendingKg={t.pendingKg}
          size="lg"
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {t.status === 'OPEN' && (
            <>
              <Button
                onClick={() => act('start')}
                loading={tripAction.isPending && tripAction.variables?.action === 'start'}
              >
                Start trip
              </Button>
              {t.freeKg > 0 && (
                <Link
                  to={`/app/my-trips/${t.id}/book`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-lacquer px-4 font-semibold text-lacquer hover:bg-lacquer-50"
                >
                  <UserPlus className="size-5" aria-hidden="true" />
                  Book space for a customer
                </Link>
              )}
              <ButtonLink variant="secondary" to={`/app/my-trips/${t.id}/edit`}>
                <Pencil className="size-4" aria-hidden="true" /> Edit trip
              </ButtonLink>
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Cancel trip
              </Button>
            </>
          )}
          {t.status === 'IN_PROGRESS' && (
            <Button
              variant="secondary"
              onClick={() => act('complete')}
              loading={tripAction.isPending}
            >
              Complete trip
            </Button>
          )}
          {(t.status === 'COMPLETED' || t.status === 'CANCELLED') && (
            <ButtonLink to={`/app/my-trips/new?copy=${t.id}`}>
              <Repeat className="size-4" aria-hidden="true" /> Post this trip again
            </ButtonLink>
          )}
        </div>
        {t.status === 'OPEN' && (
          <p className="mt-3 text-sm text-muted">
            Starting the trip closes bookings. Requests you haven't answered will expire. Got a load
            by phone? Book it for your customer here so the space and delivery are tracked.
          </p>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="req-h">
            <h2 id="req-h" className="mb-3 text-lg font-bold">
              Requests <span className="figures text-muted">({requests.length})</span>
            </h2>
            {shipments.isPending ? (
              <ListSkeleton rows={1} />
            ) : requests.length === 0 ? (
              <EmptyState
                title="No requests waiting"
                body="New booking requests from shippers appear here. This page refreshes on its own."
              />
            ) : (
              <ul className="flex flex-col gap-3">
                {requests.map((s) => (
                  <ShipmentCard key={s.id} s={s} trip={t} />
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="booked-h">
            <h2 id="booked-h" className="mb-3 text-lg font-bold">
              Booked <span className="figures text-muted">({booked.length})</span>
            </h2>
            {booked.length === 0 ? (
              <EmptyState
                title="Nothing booked yet"
                body="Accepted shipments show here with their next step: pickup, transit and delivery."
              />
            ) : (
              <ul className="flex flex-col gap-3">
                {booked.map((s) => (
                  <ShipmentCard key={s.id} s={s} trip={t} />
                ))}
              </ul>
            )}
          </section>
        </div>
        {t.status === 'IN_PROGRESS' ? (
          <CheckInPanel trip={t} />
        ) : (
          <Panel>
            <h2 className="mb-1 text-lg font-bold">Check in</h2>
            <p className="text-sm text-muted">
              {t.status === 'OPEN'
                ? 'Start the trip to post location check-ins.'
                : 'This trip is finished.'}
            </p>
          </Panel>
        )}
      </div>

      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this trip?">
        <div className="flex flex-col gap-4">
          <p className="text-muted">
            Booked shippers will see your reason. Space they booked is released.
          </p>
          <TextAreaField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
          />
          <Button
            variant="danger"
            disabled={reason.trim().length < 5}
            loading={tripAction.isPending}
            onClick={() =>
              tripAction.mutate(
                { action: 'cancel', reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success('Trip cancelled')
                    setCancelOpen(false)
                  },
                  onError: (e) => toast.error(errorMessage(e)),
                },
              )
            }
          >
            Cancel trip
          </Button>
        </div>
      </Dialog>
    </>
  )
}
