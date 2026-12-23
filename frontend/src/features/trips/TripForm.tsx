import { useMemo, type ReactNode } from 'react'
import { useFieldArray, useForm, type UseFormSetError } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowDown, ArrowUp, Plus, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { Panel } from '@/components/ui/States'
import { useCities } from '@/features/cities/api'
import { cityOptions } from '@/features/cities/options'
import { formatKg, formatRatePerKg, phoneLocal } from '@/lib/format'
import { truckTypeDefaultPayload, truckTypeLabel } from '@/lib/labels'
import { optionalText, todayPk } from '@/lib/validation'
import { normalizePkPhone } from '@/lib/format'
import type { Trip, TruckType } from '@/types/api'
import { useSuggestRate, type CreateTripInput } from './api'

const TRUCK_TYPES = Object.keys(truckTypeLabel) as TruckType[]
const TRUCK_OPTIONS = TRUCK_TYPES.map((t) => ({ value: t, label: truckTypeLabel[t] }))

const makeSchema = (dateLocked: boolean) =>
  z
    .object({
      truckType: z.enum(TRUCK_TYPES as [TruckType, ...TruckType[]], {
        message: 'Choose the truck type',
      }),
      truckRegNo: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9\- ]{3,20}$/, 'Enter the registration number, like LES-1234'),
      capacityKg: z.coerce
        .number({ message: 'Enter the free space in kg' })
        .int('Use whole kg')
        .min(100, 'At least 100 kg')
        .max(60000, 'At most 60,000 kg'),
      stops: z
        .array(z.object({ cityId: z.coerce.number().int().positive({ message: 'Choose a city' }) }))
        .min(2, 'Add at least a start and an end city')
        .max(8, 'Up to 8 stops'),
      departureDate: z.string().min(1, 'Choose the departure date'),
      rateRupees: z.coerce
        .number({ message: 'Enter your rate per kg' })
        .min(1, 'At least Rs 1 per kg')
        .max(1000, 'At most Rs 1,000 per kg'),
      driverName: optionalText(100),
      driverPhone: z
        .string()
        .trim()
        .optional()
        .refine(
          (v) => !v || normalizePkPhone(v) !== null,
          'Enter a Pakistani mobile number, like 0300 1234567',
        ),
      notes: optionalText(500),
    })
    .superRefine((v, ctx) => {
      const ids = v.stops.map((s) => s.cityId)
      if (new Set(ids).size !== ids.length)
        ctx.addIssue({
          code: 'custom',
          path: ['stops'],
          message: 'Each city can appear only once on the route',
        })
      if (!dateLocked && v.departureDate && v.departureDate < todayPk())
        ctx.addIssue({
          code: 'custom',
          path: ['departureDate'],
          message: 'Choose today or a later date',
        })
    })

type Schema = ReturnType<typeof makeSchema>
export type TripFormIn = z.input<Schema>
type TripFormOut = z.output<Schema>

/** Turns an existing trip into form values: for editing it, or posting it again. */
export function tripToForm(t: Trip): Partial<TripFormIn> {
  return {
    truckType: t.truckType,
    truckRegNo: t.truckRegNo,
    capacityKg: t.capacityKg,
    stops: t.stops.map((s) => ({ cityId: s.city.id })),
    departureDate: t.departureDate,
    rateRupees: t.ratePerKgPaisa / 100,
    driverName: t.driverName ?? '',
    driverPhone: t.driverPhone ? phoneLocal(t.driverPhone) : '',
    notes: t.notes ?? '',
  }
}

export interface TripLocks {
  /** Truck and registration belong to the trip; post a new one for another truck. */
  truck?: boolean
  /** Shippers have sent requests, so the cities are fixed. */
  route?: boolean
  /** A booking was accepted for this date. */
  date?: boolean
  /** Kilos already promised; the free space cannot go below this. */
  bookedKg?: number
}

/** The one form for posting, repeating and editing a trip. */
export function TripForm({
  initial,
  locks = {},
  submitLabel,
  pending,
  onSubmit,
  footer,
}: {
  initial?: Partial<TripFormIn>
  locks?: TripLocks
  submitLabel: string
  pending: boolean
  onSubmit: (input: CreateTripInput, setError: UseFormSetError<TripFormIn>) => void
  footer?: ReactNode
}) {
  const cities = useCities()
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<TripFormIn, unknown, TripFormOut>({
    resolver: zodResolver(makeSchema(Boolean(locks.date))),
    defaultValues: {
      stops: [{ cityId: 0 }, { cityId: 0 }],
      departureDate: todayPk(),
      ...initial,
    },
  })
  const { fields, append, remove, swap } = useFieldArray({ control, name: 'stops' })
  const cityList = useMemo(() => cityOptions(cities.data), [cities.data])

  const truckType = watch('truckType') as TruckType | undefined
  const stopIds = (watch('stops') ?? []).map((s) => Number(s.cityId)).filter((id) => id > 0)
  const suggestion = useSuggestRate(truckType || undefined, stopIds)

  const submit = handleSubmit((v) =>
    onSubmit(
      {
        truckType: v.truckType,
        truckRegNo: v.truckRegNo.toUpperCase(),
        capacityKg: v.capacityKg,
        stopCityIds: v.stops.map((s) => s.cityId),
        departureDate: v.departureDate,
        ratePerKgPaisa: Math.round(v.rateRupees * 100),
        driverName: v.driverName,
        driverPhone: v.driverPhone ? (normalizePkPhone(v.driverPhone) ?? undefined) : undefined,
        notes: v.notes,
      },
      setError,
    ),
  )

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start"
    >
      <div className="flex flex-col gap-5">
        <Panel>
          <h2 className="mb-4 text-lg font-bold">Route</h2>
          <p className="mb-4 text-sm text-muted">
            {locks.route
              ? 'Shippers have already sent requests for this route, so the cities cannot change.'
              : 'Add the cities in the order the truck passes them. Shippers between any two of them can book.'}
          </p>
          <ol className="flex flex-col gap-3">
            {fields.map((field, i) => (
              <li key={field.id} className="flex items-end gap-2">
                <FormCombobox
                  control={control}
                  name={`stops.${i}.cityId`}
                  label={
                    i === 0 ? 'Starting city' : i === fields.length - 1 ? 'Final city' : `Stop ${i}`
                  }
                  placeholder="Type a city"
                  options={cityList}
                  wrapperClassName="flex-1"
                  disabled={locks.route}
                  error={errors.stops?.[i]?.cityId?.message}
                />
                <div className={`flex gap-1 pb-0.5 ${locks.route ? 'hidden' : ''}`}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Move stop ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() => swap(i, i - 1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Move stop ${i + 1} down`}
                    disabled={i === fields.length - 1}
                    onClick={() => swap(i, i + 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove stop ${i + 1}`}
                    disabled={fields.length <= 2}
                    onClick={() => remove(i)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
          {errors.stops?.message && (
            <p className="mt-2 text-sm text-chili" role="alert">
              {errors.stops.message}
            </p>
          )}
          {errors.stops?.root?.message && (
            <p className="mt-2 text-sm text-chili" role="alert">
              {errors.stops.root.message}
            </p>
          )}
          <Button
            variant="secondary"
            size="sm"
            className={`mt-4 ${locks.route ? 'hidden' : ''}`}
            icon={<Plus className="size-4" />}
            disabled={fields.length >= 8}
            onClick={() => append({ cityId: 0 })}
          >
            Add a stop
          </Button>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">Truck and space</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormCombobox
              control={control}
              name="truckType"
              label="Truck type"
              placeholder="Choose a truck type"
              options={TRUCK_OPTIONS}
              disabled={locks.truck}
              error={errors.truckType?.message}
              onValueChange={(t) => {
                if (t) setValue('capacityKg', truckTypeDefaultPayload[t as TruckType])
              }}
            />
            <TextField
              label="Registration number"
              placeholder="LES-1234"
              autoCapitalize="characters"
              readOnly={locks.truck}
              error={errors.truckRegNo?.message}
              {...register('truckRegNo')}
            />
            <TextField
              label="Free space"
              type="number"
              inputMode="numeric"
              suffix="kg"
              hint={
                locks.bookedKg
                  ? `Total for this trip. ${formatKg(locks.bookedKg)} is already booked.`
                  : 'How much you can carry on this trip.'
              }
              error={errors.capacityKg?.message}
              {...register('capacityKg')}
            />
            <TextField
              label="Departure date"
              type="date"
              min={locks.date ? undefined : todayPk()}
              readOnly={locks.date}
              hint={locks.date ? 'Fixed, because a booking was accepted for it.' : undefined}
              error={errors.departureDate?.message}
              {...register('departureDate')}
            />
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">Driver and notes (optional)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Driver name"
              error={errors.driverName?.message}
              {...register('driverName')}
            />
            <TextField
              label="Driver mobile"
              type="tel"
              inputMode="tel"
              placeholder="0300 1234567"
              error={errors.driverPhone?.message}
              {...register('driverPhone')}
            />
            <TextAreaField
              label="Notes for shippers"
              wrapperClassName="sm:col-span-2"
              placeholder="Covered truck, loading help available…"
              error={errors.notes?.message}
              {...register('notes')}
            />
          </div>
        </Panel>
      </div>

      <Panel className="lg:sticky lg:top-6">
        <h2 className="mb-4 text-lg font-bold">Rate</h2>
        <TextField
          label="Your rate"
          type="number"
          inputMode="decimal"
          step="0.5"
          prefix="Rs"
          suffix="/kg"
          error={errors.rateRupees?.message}
          {...register('rateRupees')}
        />
        <div className="mt-4 rounded-[var(--radius-control)] bg-marigold-50 p-3 text-sm">
          {suggestion.data ? (
            <>
              <p className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="size-4 text-ink" aria-hidden="true" />
                Suggested: {formatRatePerKg(suggestion.data.suggestedRatePerKgPaisa)}
              </p>
              <p className="mt-1 text-muted">
                Fills quickly between {formatRatePerKg(suggestion.data.minPaisa)} and{' '}
                {formatRatePerKg(suggestion.data.maxPaisa)} for ~
                {suggestion.data.distanceKm.toLocaleString('en-PK')} km (estimate).
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() =>
                  setValue('rateRupees', suggestion.data.suggestedRatePerKgPaisa / 100, {
                    shouldValidate: true,
                  })
                }
              >
                Use suggested rate
              </Button>
            </>
          ) : (
            <p className="text-muted">
              Choose a truck type and at least two cities to see a suggested rate.
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={pending}>
          {submitLabel}
        </Button>
        {footer}
      </Panel>
    </form>
  )
}
