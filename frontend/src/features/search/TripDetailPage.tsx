import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field'
import { ErrorState, ListSkeleton, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { LoadBar } from '@/components/domain/LoadBar'
import { PriceBreakdown } from '@/components/domain/PriceBreakdown'
import { RouteLine } from '@/components/domain/RouteLine'
import { TripStatusPill } from '@/components/domain/StatusPill'
import { useTrip } from '@/features/trips/api'
import { useCreateShipment, useQuote } from '@/features/shipments/api'
import { formatKg, formatRatePerKg, formatTripDate } from '@/lib/format'
import { goodsCategoryLabel, truckTypeLabel } from '@/lib/labels'
import { applyServerErrors, optionalText, pkPhone, text } from '@/lib/validation'
import { ApiError } from '@/lib/http'
import type { GoodsCategory, Trip } from '@/types/api'

const CATEGORIES = Object.keys(goodsCategoryLabel) as GoodsCategory[]

function makeSchema(trip: Trip) {
  const seqOf = (cityId: number) => trip.stops.find((s) => s.city.id === cityId)?.seq ?? -1
  return z
    .object({
      pickupCityId: z.coerce.number().int().positive({ message: 'Choose the pickup city' }),
      dropCityId: z.coerce.number().int().positive({ message: 'Choose the drop-off city' }),
      weightKg: z.coerce
        .number({ message: 'Enter the weight' })
        .int('Use whole kg')
        .min(1, 'At least 1 kg')
        .max(trip.freeKg, `This truck has ${formatKg(trip.freeKg)} free`),
      goodsCategory: z.enum(CATEGORIES as [GoodsCategory, ...GoodsCategory[]], {
        message: 'Choose the type of goods',
      }),
      goodsDescription: text('Description'),
      pickupAddress: text('Pickup address'),
      dropAddress: text('Drop-off address'),
      receiverName: text('Receiver name', 2, 100),
      receiverPhone: pkPhone,
      notes: optionalText(500),
    })
    .refine((v) => seqOf(v.pickupCityId) < seqOf(v.dropCityId), {
      path: ['dropCityId'],
      message: 'Drop-off must come after pickup on this route',
    })
}

function BookingForm({
  trip,
  from,
  to,
  kg,
}: {
  trip: Trip
  from?: number
  to?: number
  kg?: number
}) {
  const schema = makeSchema(trip)
  type FormIn = z.input<typeof schema>
  type FormOut = z.output<typeof schema>
  const create = useCreateShipment()
  const toast = useToast()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      pickupCityId: from ?? trip.stops[0].city.id,
      dropCityId: to ?? trip.stops[trip.stops.length - 1].city.id,
      weightKg: kg ?? 500,
      goodsCategory: 'GENERAL',
    },
  })

  const pickupCityId = Number(watch('pickupCityId'))
  const dropCityId = Number(watch('dropCityId'))
  const weightKg = Number(watch('weightKg'))
  const quote = useQuote({
    tripId: trip.id,
    pickupCityId,
    dropCityId,
    weightKg: weightKg > 0 && weightKg <= trip.freeKg ? weightKg : undefined,
  })

  const segmentStart = trip.stops.find((s) => s.city.id === pickupCityId)?.seq ?? -1
  const segmentEnd = trip.stops.find((s) => s.city.id === dropCityId)?.seq ?? -1

  const onSubmit = handleSubmit((v) =>
    create.mutate(
      { tripId: trip.id, ...v },
      {
        onSuccess: (s) => {
          toast.success('Booking requested')
          navigate(`/app/shipments/${s.id}`)
        },
        onError: (e) => {
          if (!applyServerErrors(e, setError)) toast.error(errorMessage(e))
        },
      },
    ),
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <form id="booking" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Panel>
          <h2 className="mb-4 text-lg font-bold">Your shipment</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Pickup city"
              error={errors.pickupCityId?.message}
              {...register('pickupCityId')}
            >
              {trip.stops.slice(0, -1).map((s) => (
                <option key={s.id} value={s.city.id}>
                  {s.city.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Drop-off city"
              error={errors.dropCityId?.message}
              {...register('dropCityId')}
            >
              {trip.stops.slice(1).map((s) => (
                <option key={s.id} value={s.city.id}>
                  {s.city.name}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Weight"
              type="number"
              inputMode="numeric"
              suffix="kg"
              hint={`Up to ${formatKg(trip.freeKg)}`}
              error={errors.weightKg?.message}
              {...register('weightKg')}
            />
            <SelectField
              label="Type of goods"
              error={errors.goodsCategory?.message}
              {...register('goodsCategory')}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {goodsCategoryLabel[c]}
                </option>
              ))}
            </SelectField>
            <TextField
              label="What are you sending?"
              wrapperClassName="sm:col-span-2"
              placeholder="20 cartons of cotton fabric"
              error={errors.goodsDescription?.message}
              {...register('goodsDescription')}
            />
          </div>
        </Panel>
        <Panel>
          <h2 className="mb-4 text-lg font-bold">Pickup and delivery</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextAreaField
              label="Pickup address"
              error={errors.pickupAddress?.message}
              {...register('pickupAddress')}
            />
            <TextAreaField
              label="Drop-off address"
              error={errors.dropAddress?.message}
              {...register('dropAddress')}
            />
            <TextField
              label="Receiver name"
              error={errors.receiverName?.message}
              {...register('receiverName')}
            />
            <TextField
              label="Receiver mobile"
              type="tel"
              inputMode="tel"
              placeholder="0300 1234567"
              hint="You'll share the delivery code with them."
              error={errors.receiverPhone?.message}
              {...register('receiverPhone')}
            />
            <TextAreaField
              label="Notes for the carrier (optional)"
              wrapperClassName="sm:col-span-2"
              error={errors.notes?.message}
              {...register('notes')}
            />
          </div>
        </Panel>
      </form>

      <Panel className="lg:sticky lg:top-6">
        <h2 className="mb-2 text-lg font-bold">Price</h2>
        {quote.data ? (
          <PriceBreakdown {...quote.data} />
        ) : quote.isError ? (
          <p className="text-sm text-chili">
            {quote.error instanceof ApiError
              ? quote.error.message
              : 'Could not price this shipment.'}
          </p>
        ) : (
          <p className="text-sm text-muted">
            {segmentStart >= 0 && segmentEnd > segmentStart
              ? 'Calculating…'
              : 'Choose pickup, drop-off and weight to see your price.'}
          </p>
        )}
        <p className="mt-3 text-sm text-muted">
          Pay the carrier directly. You're only charged for your weight, never the whole truck.
        </p>
        <Button
          type="submit"
          form="booking"
          size="lg"
          className="mt-5 w-full"
          loading={create.isPending}
        >
          Request booking
        </Button>
      </Panel>
    </div>
  )
}

export function TripDetailPage() {
  const { id = '' } = useParams()
  const [sp] = useSearchParams()
  const trip = useTrip(id)
  const from = Number(sp.get('from')) || undefined
  const to = Number(sp.get('to')) || undefined
  const kg = Number(sp.get('kg')) || undefined

  if (trip.isPending) return <ListSkeleton rows={2} />
  if (trip.isError) return <ErrorState error={trip.error} onRetry={() => void trip.refetch()} />
  const t = trip.data
  const ps = t.stops.find((s) => s.city.id === from)?.seq ?? -1
  const ds = t.stops.find((s) => s.city.id === to)?.seq ?? -1

  return (
    <>
      <header className="mb-6 flex flex-col gap-3">
        <Link to={`/app/search?${sp.toString()}`} className="text-sm font-semibold text-cobalt">
          Back to results
        </Link>
        <h1 className="font-display text-2xl md:text-4xl">
          {t.stops.map((s) => s.city.name).join(' — ')}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <TripStatusPill status={t.status} />
          <span className="figures text-muted">
            Departs {formatTripDate(t.departureDate)} · {truckTypeLabel[t.truckType]} ·{' '}
            {formatRatePerKg(t.ratePerKgPaisa)}
          </span>
        </div>
      </header>

      <div className="mb-6 grid gap-4 md:grid-cols-[280px_1fr]">
        <Panel>
          <h2 className="mb-4 text-lg font-bold">Route</h2>
          <RouteLine
            stops={t.stops.map((s) => ({
              key: s.id,
              city: s.city,
              inSegment: ps >= 0 && ds > ps ? s.seq >= ps && s.seq <= ds : undefined,
              isPickup: s.seq === ps,
              isDrop: s.seq === ds,
            }))}
          />
        </Panel>
        <Panel className="flex flex-col gap-4">
          <div>
            <h2 className="mb-3 text-lg font-bold">Free space</h2>
            <LoadBar capacityKg={t.capacityKg} bookedKg={t.bookedKg} size="lg" />
          </div>
          <div className="border-t border-dust pt-4">
            <p className="font-semibold">{t.carrier.businessName ?? t.carrier.fullName}</p>
            <p className="text-sm text-muted">
              {t.carrier.fullName} · <span className="figures">{t.carrier.completedTrips}</span>{' '}
              trips completed · Truck {t.truckRegNo}
            </p>
            {t.notes && <p className="mt-2 text-sm">“{t.notes}”</p>}
          </div>
        </Panel>
      </div>

      {t.status === 'OPEN' && t.freeKg > 0 ? (
        <BookingForm trip={t} from={from} to={to} kg={kg} />
      ) : (
        <Panel>
          <p className="font-semibold">This truck is no longer taking bookings.</p>
          <Link
            to="/app/search"
            className="mt-2 inline-block font-semibold text-cobalt underline underline-offset-4"
          >
            Find another truck
          </Link>
        </Panel>
      )}
    </>
  )
}
