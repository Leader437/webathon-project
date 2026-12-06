import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Plus, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field'
import { PageHeader, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCities } from '@/features/cities/api'
import { formatRatePerKg } from '@/lib/format'
import { truckTypeDefaultPayload, truckTypeLabel } from '@/lib/labels'
import { applyServerErrors, optionalText, todayPk } from '@/lib/validation'
import { normalizePkPhone } from '@/lib/format'
import type { TruckType } from '@/types/api'
import { useCreateTrip, useSuggestRate } from './api'

const TRUCK_TYPES = Object.keys(truckTypeLabel) as TruckType[]

const schema = z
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
    if (v.departureDate && v.departureDate < todayPk())
      ctx.addIssue({
        code: 'custom',
        path: ['departureDate'],
        message: 'Choose today or a later date',
      })
  })

type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

export function PostTripPage() {
  const cities = useCities()
  const createTrip = useCreateTrip()
  const toast = useToast()
  const navigate = useNavigate()

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { stops: [{ cityId: 0 }, { cityId: 0 }], departureDate: todayPk() },
  })
  const { fields, append, remove, swap } = useFieldArray({ control, name: 'stops' })

  const truckType = watch('truckType') as TruckType | undefined
  const stopIds = (watch('stops') ?? []).map((s) => Number(s.cityId)).filter((id) => id > 0)
  const suggestion = useSuggestRate(truckType || undefined, stopIds)

  const onSubmit = handleSubmit((v) =>
    createTrip.mutate(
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
      {
        onSuccess: (trip) => {
          toast.success('Return trip posted')
          navigate(`/app/my-trips/${trip.id}`)
        },
        onError: (error) => {
          if (!applyServerErrors(error, setError)) toast.error(errorMessage(error))
        },
      },
    ),
  )

  return (
    <>
      <PageHeader
        title="Post a return trip"
        subtitle="Shippers on your route can book the free space by the kilo."
      />
      <form
        onSubmit={onSubmit}
        noValidate
        className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start"
      >
        <div className="flex flex-col gap-5">
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Route</h2>
            <p className="mb-4 text-sm text-muted">
              Add the cities in the order the truck passes them. Shippers between any two of them
              can book.
            </p>
            <ol className="flex flex-col gap-3">
              {fields.map((field, i) => (
                <li key={field.id} className="flex items-end gap-2">
                  <SelectField
                    label={
                      i === 0
                        ? 'Starting city'
                        : i === fields.length - 1
                          ? 'Final city'
                          : `Stop ${i}`
                    }
                    wrapperClassName="flex-1"
                    error={errors.stops?.[i]?.cityId?.message}
                    {...register(`stops.${i}.cityId`)}
                  >
                    <option value={0}>Choose a city</option>
                    {cities.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </SelectField>
                  <div className="flex gap-1 pb-0.5">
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
              className="mt-4"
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
              <SelectField
                label="Truck type"
                error={errors.truckType?.message}
                {...register('truckType', {
                  onChange: (e) => {
                    const t = e.target.value as TruckType
                    if (t) setValue('capacityKg', truckTypeDefaultPayload[t])
                  },
                })}
              >
                <option value="">Choose a truck type</option>
                {TRUCK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {truckTypeLabel[t]}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Registration number"
                placeholder="LES-1234"
                autoCapitalize="characters"
                error={errors.truckRegNo?.message}
                {...register('truckRegNo')}
              />
              <TextField
                label="Free space"
                type="number"
                inputMode="numeric"
                suffix="kg"
                hint="How much you can carry on this trip."
                error={errors.capacityKg?.message}
                {...register('capacityKg')}
              />
              <TextField
                label="Departure date"
                type="date"
                min={todayPk()}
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
          <Button type="submit" size="lg" className="mt-5 w-full" loading={createTrip.isPending}>
            Post return trip
          </Button>
        </Panel>
      </form>
    </>
  )
}
