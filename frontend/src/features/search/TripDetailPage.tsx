import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ErrorState, ListSkeleton, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { LoadBar } from '@/components/domain/LoadBar'
import { PriceBreakdown } from '@/components/domain/PriceBreakdown'
import { RouteLine } from '@/components/domain/RouteLine'
import { TripStatusPill } from '@/components/domain/StatusPill'
import { PersonLine } from '@/components/domain/Trust'
import { useTrip } from '@/features/trips/api'
import { useCreateShipment, useQuote, useShipment } from '@/features/shipments/api'
import { formatKg, formatRatePerKg, formatTripDate, phoneLocal } from '@/lib/format'
import { goodsCategoryLabel, truckTypeLabel } from '@/lib/labels'
import { applyServerErrors, optionalText, pkPhone, text } from '@/lib/validation'
import { ApiError } from '@/lib/http'
import type { GoodsCategory, Shipment, Trip } from '@/types/api'

const CATEGORIES = Object.keys(goodsCategoryLabel) as GoodsCategory[]
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: goodsCategoryLabel[c] }))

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
  again,
}: {
  trip: Trip
  from?: number
  to?: number
  kg?: number
  /** An earlier shipment to repeat: its goods, addresses and receiver are filled in. */
  again?: Shipment
}) {
  const schema = makeSchema(trip)
  type FormIn = z.input<typeof schema>
  type FormOut = z.output<typeof schema>
  const create = useCreateShipment()
  const toast = useToast()
  const navigate = useNavigate()
  const {
    register,
    control,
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
      goodsCategory: again?.goodsCategory ?? 'GENERAL',
      goodsDescription: again?.goodsDescription,
      pickupAddress: again?.pickupAddress,
      dropAddress: again?.dropAddress,
      receiverName: again?.receiverName,
      receiverPhone: again && phoneLocal(again.receiverPhone),
      notes: again?.notes ?? undefined,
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
            <FormCombobox
              control={control}
              name="pickupCityId"
              label="Pickup city"
              options={trip.stops
                .slice(0, -1)
                .map((s) => ({ value: String(s.city.id), label: s.city.name }))}
              error={errors.pickupCityId?.message}
            />
            <FormCombobox
              control={control}
              name="dropCityId"
              label="Drop-off city"
              options={trip.stops
                .slice(1)
                .map((s) => ({ value: String(s.city.id), label: s.city.name }))}
              error={errors.dropCityId?.message}
            />
            <TextField
              label="Weight"
              type="number"
              inputMode="numeric"
              suffix="kg"
              hint={`Up to ${formatKg(trip.freeKg)}`}
              error={errors.weightKg?.message}
              {...register('weightKg')}
            />
            <FormCombobox
              control={control}
              name="goodsCategory"
              label="Type of goods"
              options={CATEGORY_OPTIONS}
              error={errors.goodsCategory?.message}
            />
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
        <p className="mt-3 text-sm text-muted">
          By requesting, you confirm nothing in the load is on the{' '}
          <Link
            to="/prohibited-goods"
            target="_blank"
            className="font-semibold text-cobalt underline underline-offset-4"
          >
            list of goods you cannot send
          </Link>
          .
        </p>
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
  const againId = sp.get('again') ?? ''
  const again = useShipment(againId, Boolean(againId))

  // A repeat that cannot be loaded is no reason to block the booking form.
  if (trip.isPending || (againId && again.isPending)) return <ListSkeleton rows={2} />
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
            <PersonLine
              id={t.carrier.id}
              name={t.carrier.businessName ?? t.carrier.fullName}
              trust={t.carrier}
            />
            <p className="mt-0.5 text-sm text-muted">
              {t.carrier.fullName} · <span className="figures">{t.carrier.completedTrips}</span>{' '}
              trips completed · Truck {t.truckRegNo}
            </p>
            {t.notes && <p className="mt-2 text-sm">“{t.notes}”</p>}
          </div>
        </Panel>
      </div>

      {t.status === 'OPEN' && t.freeKg > 0 ? (
        <BookingForm trip={t} from={from} to={to} kg={kg} again={again.data} />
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
