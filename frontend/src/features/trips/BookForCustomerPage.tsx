import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ErrorState, ListSkeleton, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { LoadBar } from '@/components/domain/LoadBar'
import { useQuote } from '@/features/shipments/api'
import { ApiError } from '@/lib/http'
import { formatKg, formatMoney, formatRatePerKg } from '@/lib/format'
import { goodsCategoryLabel } from '@/lib/labels'
import { applyServerErrors, optionalText, pkPhone, text } from '@/lib/validation'
import type { GoodsCategory, Trip } from '@/types/api'
import { useCreateDirectBooking, useTrip } from './api'

const CATEGORIES = Object.keys(goodsCategoryLabel) as GoodsCategory[]
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: goodsCategoryLabel[c] }))

function makeSchema(trip: Trip) {
  const seqOf = (cityId: number) => trip.stops.find((s) => s.city.id === cityId)?.seq ?? -1
  return z
    .object({
      partyName: text('Customer name', 2, 100),
      partyPhone: pkPhone,
      pickupCityId: z.coerce.number().int().positive({ message: 'Choose the pickup city' }),
      dropCityId: z.coerce.number().int().positive({ message: 'Choose the drop-off city' }),
      weightKg: z.coerce
        .number({ message: 'Enter the weight' })
        .int('Use whole kg')
        .min(1, 'At least 1 kg')
        .max(trip.freeKg, `Only ${formatKg(trip.freeKg)} is free on this truck`),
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

function BookForm({ trip }: { trip: Trip }) {
  const schema = makeSchema(trip)
  type FormIn = z.input<typeof schema>
  type FormOut = z.output<typeof schema>
  const book = useCreateDirectBooking(trip.id)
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
      pickupCityId: trip.stops[0].city.id,
      dropCityId: trip.stops[trip.stops.length - 1].city.id,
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

  const onSubmit = handleSubmit((v) =>
    book.mutate(v, {
      onSuccess: (s) => {
        toast.success(`Space booked for ${s.shipper.fullName}`)
        navigate(`/app/shipments/${s.id}`)
      },
      onError: (e) => {
        if (!applyServerErrors(e, setError)) toast.error(errorMessage(e))
      },
    }),
  )

  const stopOptions = (stops: Trip['stops']) =>
    stops.map((s) => ({ value: String(s.city.id), label: s.city.name }))

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
      <form id="direct-booking" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Panel>
          <h2 className="mb-1 text-lg font-bold">Your customer</h2>
          <p className="mb-4 text-sm text-muted">
            Someone who booked with you directly, by phone or at the adda. They don't need a
            WapsiLoad account.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Customer or business name"
              autoComplete="off"
              error={errors.partyName?.message}
              {...register('partyName')}
            />
            <TextField
              label="Customer mobile"
              type="tel"
              inputMode="tel"
              placeholder="0300 1234567"
              error={errors.partyPhone?.message}
              {...register('partyPhone')}
            />
          </div>
        </Panel>
        <Panel>
          <h2 className="mb-4 text-lg font-bold">The load</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormCombobox
              control={control}
              name="pickupCityId"
              label="Pickup city"
              options={stopOptions(trip.stops.slice(0, -1))}
              error={errors.pickupCityId?.message}
            />
            <FormCombobox
              control={control}
              name="dropCityId"
              label="Drop-off city"
              options={stopOptions(trip.stops.slice(1))}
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
              label="What is it?"
              placeholder="20 cartons of crockery"
              wrapperClassName="sm:col-span-2"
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
              hint="They give the delivery code to your driver on arrival."
              error={errors.receiverPhone?.message}
              {...register('receiverPhone')}
            />
            <TextAreaField
              label="Notes (optional)"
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
          <dl className="figures flex flex-col divide-y divide-dust">
            <div className="flex justify-between py-2">
              <dt className="font-sans">Distance</dt>
              <dd>{quote.data.distanceKm} km</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="font-sans">Rate</dt>
              <dd>{formatRatePerKg(quote.data.ratePerKgPaisa)}</dd>
            </div>
            <div className="flex justify-between py-2 text-lacquer">
              <dt className="font-sans font-semibold">Customer pays</dt>
              <dd className="text-xl">{formatMoney(quote.data.freightPaisa)}</dd>
            </div>
          </dl>
        ) : quote.isError ? (
          <p className="text-sm text-chili">
            {quote.error instanceof ApiError ? quote.error.message : 'Could not price this load.'}
          </p>
        ) : (
          <p className="text-sm text-muted">Choose the cities and weight to see the price.</p>
        )}
        <p className="mt-3 text-sm text-muted">
          Priced at your trip's rate, like any other booking. It's confirmed at once: the space is
          reserved and you get a delivery code and tracking link to send to your customer.
        </p>
        <Button
          type="submit"
          form="direct-booking"
          size="lg"
          className="mt-5 w-full"
          icon={<UserPlus className="size-5" />}
          loading={book.isPending}
        >
          Book the space
        </Button>
      </Panel>
    </div>
  )
}

export function BookForCustomerPage() {
  const { id = '' } = useParams()
  const trip = useTrip(id)
  if (trip.isPending) return <ListSkeleton rows={2} />
  if (trip.isError) return <ErrorState error={trip.error} onRetry={() => void trip.refetch()} />
  const t = trip.data
  return (
    <>
      <header className="mb-6 flex flex-col gap-3">
        <Link to={`/app/my-trips/${t.id}`} className="text-sm font-semibold text-cobalt">
          Back to trip
        </Link>
        <h1 className="font-display text-2xl md:text-4xl">Book space for a customer</h1>
        <p className="text-muted">{t.stops.map((s) => s.city.name).join(' — ')}</p>
      </header>
      {t.status !== 'OPEN' ? (
        <Panel>
          <p>Space can only be booked while the trip is open, before you start it.</p>
        </Panel>
      ) : t.freeKg <= 0 ? (
        <Panel>
          <p>This truck is full.</p>
        </Panel>
      ) : (
        <>
          <Panel className="mb-6">
            <LoadBar
              capacityKg={t.capacityKg}
              bookedKg={t.bookedKg}
              pendingKg={t.pendingKg}
              size="lg"
            />
          </Panel>
          <BookForm trip={t} />
        </>
      )}
    </>
  )
}
