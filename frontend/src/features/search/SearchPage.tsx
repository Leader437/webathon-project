import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, PackageSearch, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextField } from '@/components/ui/Field'
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Panel } from '@/components/ui/States'
import { LoadBar } from '@/components/domain/LoadBar'
import { RouteInline } from '@/components/domain/RouteLine'
import { Rating, VerifiedBadge } from '@/components/domain/Trust'
import { useCities } from '@/features/cities/api'
import { cityOptions } from '@/features/cities/options'
import { WatchedRoutes, WatchRoute } from '@/features/route-alerts/WatchRoute'
import { useSearchTrips, type SearchParams } from '@/features/shipments/api'
import { formatKg, formatMoney, formatRatePerKg, formatTripDate } from '@/lib/format'
import { truckTypeShort } from '@/lib/labels'
import { todayPk } from '@/lib/validation'
import type { SearchResult } from '@/types/api'

const FLEX_OPTIONS = [
  { value: '0', label: 'Exact date' },
  { value: '1', label: '± 1 day' },
  { value: '2', label: '± 2 days' },
  { value: '5', label: '± 5 days' },
]
const SORT_OPTIONS = [
  { value: 'price', label: 'Lowest price' },
  { value: 'date', label: 'Earliest departure' },
]

const schema = z
  .object({
    originCityId: z.coerce.number().int().positive({ message: 'Choose where the goods start' }),
    destinationCityId: z.coerce.number().int().positive({ message: 'Choose where the goods go' }),
    date: z.string().min(1, 'Choose a date'),
    weightKg: z.coerce
      .number({ message: 'Enter the weight' })
      .int('Use whole kg')
      .min(1, 'At least 1 kg')
      .max(60000, 'At most 60,000 kg'),
    flexDays: z.coerce.number().int().min(0).max(7),
    sort: z.enum(['price', 'date']),
  })
  .refine((v) => v.originCityId !== v.destinationCityId, {
    path: ['destinationCityId'],
    message: 'Choose a different city from the start',
  })
  .refine((v) => v.date >= todayPk(), { path: ['date'], message: 'Choose today or a later date' })

type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

function ResultRow({ r, params }: { r: SearchResult; params: SearchParams }) {
  const { trip, quote } = r
  const pickupSeq = trip.stops.find((s) => s.id === r.pickupStopId)?.seq ?? 0
  const dropSeq = trip.stops.find((s) => s.id === r.dropStopId)?.seq ?? 0
  // Carry the whole search (date, flex, sort too) so 'Back to results' restores it.
  const search =
    useLocation().search ||
    `?from=${params.originCityId}&to=${params.destinationCityId}&kg=${params.weightKg}`
  const to = `/app/trips/${trip.id}${search}`
  return (
    <li>
      <Link
        to={to}
        className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-dust bg-sheet p-4 transition-colors hover:border-ink/30 md:flex-row md:items-center md:gap-6 md:p-5"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <RouteInline
            stops={trip.stops.map((s) => ({
              key: s.id,
              city: s.city,
              inSegment: s.seq >= pickupSeq && s.seq <= dropSeq,
            }))}
            className="text-lg"
          />
          <p className="figures text-sm text-muted">
            {formatTripDate(trip.departureDate)} · {truckTypeShort[trip.truckType]} ·{' '}
            {trip.carrier.completedTrips} trips completed
          </p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-semibold">
              {trip.carrier.businessName ?? trip.carrier.fullName}
            </span>
            {trip.carrier.verified && <VerifiedBadge />}
            <Rating avg={trip.carrier.ratingAvg} count={trip.carrier.ratingCount} />
          </p>
          <LoadBar capacityKg={trip.capacityKg} bookedKg={trip.bookedKg} size="sm" />
        </div>
        <div className="flex items-end justify-between gap-4 md:w-48 md:flex-col md:items-end">
          <div className="md:text-right">
            <p className="figures text-2xl">{formatMoney(quote.freightPaisa)}</p>
            <p className="figures text-sm text-muted">{formatRatePerKg(quote.ratePerKgPaisa)}</p>
          </div>
          {quote.savingPaisa > 0 && (
            <p className="figures rounded-full bg-lacquer-50 px-2.5 py-0.5 text-sm text-lacquer">
              Save ~{formatMoney(quote.savingPaisa)}
            </p>
          )}
        </div>
      </Link>
    </li>
  )
}

export function SearchPage() {
  const cities = useCities()
  const [sp, setSp] = useSearchParams()

  const params: SearchParams | null = useMemo(() => {
    const o = Number(sp.get('from')),
      d = Number(sp.get('to')),
      w = Number(sp.get('kg'))
    const date = sp.get('date')
    if (!o || !d || !w || !date) return null
    return {
      originCityId: o,
      destinationCityId: d,
      date,
      weightKg: w,
      flexDays: Number(sp.get('flex') ?? 2),
      sort: sp.get('sort') === 'date' ? 'date' : 'price',
    }
  }, [sp])

  const results = useSearchTrips(params)
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      originCityId: params?.originCityId ?? 0,
      destinationCityId: params?.destinationCityId ?? 0,
      date: params?.date ?? todayPk(),
      weightKg: params?.weightKg ?? 800,
      flexDays: params?.flexDays ?? 2,
      sort: params?.sort ?? 'price',
    },
    // Links from alerts and saved routes change the URL while this page is open.
    values: params ?? undefined,
  })

  const onSubmit = handleSubmit((v) =>
    setSp({
      from: String(v.originCityId),
      to: String(v.destinationCityId),
      date: v.date,
      kg: String(v.weightKg),
      flex: String(v.flexDays),
      sort: v.sort,
      ...(sp.get('again') ? { again: sp.get('again')! } : {}),
    }),
  )

  const swap = () => {
    const { originCityId, destinationCityId } = getValues()
    setValue('originCityId', destinationCityId)
    setValue('destinationCityId', originCityId)
  }

  const cityList = useMemo(() => cityOptions(cities.data), [cities.data])
  const routeKey = params ? `${params.originCityId}-${params.destinationCityId}-${params.date}` : ''
  const cityName = (id?: number) => cities.data?.find((c) => c.id === id)?.name ?? ''

  return (
    <>
      <PageHeader
        title="Find space on a truck"
        subtitle="Trucks that pass through both your cities, in the right order. Pay only for your weight."
      />
      <Panel className="mb-6">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr]">
            <FormCombobox
              control={control}
              name="originCityId"
              label="From"
              placeholder="Type a city"
              options={cityList}
              error={errors.originCityId?.message}
            />
            <Button
              variant="ghost"
              className="self-end"
              aria-label="Swap from and to"
              onClick={swap}
            >
              <ArrowLeftRight className="size-5" />
            </Button>
            <FormCombobox
              control={control}
              name="destinationCityId"
              label="To"
              placeholder="Type a city"
              options={cityList}
              error={errors.destinationCityId?.message}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
            <TextField
              label="Date"
              type="date"
              min={todayPk()}
              error={errors.date?.message}
              {...register('date')}
            />
            <TextField
              label="Weight"
              type="number"
              inputMode="numeric"
              suffix="kg"
              error={errors.weightKg?.message}
              {...register('weightKg')}
            />
            <FormCombobox
              control={control}
              name="flexDays"
              label="Flexibility"
              options={FLEX_OPTIONS}
            />
            <FormCombobox control={control} name="sort" label="Sort by" options={SORT_OPTIONS} />
            <Button
              type="submit"
              size="lg"
              className="self-end sm:col-span-2 xl:col-span-1"
              icon={<Search className="size-5" />}
            >
              Find trucks
            </Button>
          </div>
        </form>
      </Panel>

      {!params ? (
        <div className="flex flex-col gap-6">
          <EmptyState
            icon={<PackageSearch className="size-7" />}
            title="Where are your goods going?"
            body="Choose the two cities, the date and the weight. You'll see every truck already making that trip with enough free space."
          />
          <WatchedRoutes />
        </div>
      ) : results.isPending ? (
        <ListSkeleton />
      ) : results.isError ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : results.data.length === 0 ? (
        <div className="flex flex-col gap-6">
          <WatchRoute
            key={routeKey}
            params={params}
            from={cityName(params.originCityId)}
            to={cityName(params.destinationCityId)}
            empty
          />
          <p className="text-muted">
            You can also try ± 5 days, a lower weight, or a nearby city on the same highway.
          </p>
          <WatchedRoutes />
        </div>
      ) : (
        <>
          <p className="mb-3 text-muted" role="status">
            <span className="figures text-ink">{results.data.length}</span>{' '}
            {results.data.length === 1 ? 'truck' : 'trucks'} with at least{' '}
            <span className="figures text-ink">{formatKg(params.weightKg)}</span> free
          </p>
          <ul className="flex flex-col gap-3">
            {results.data.map((r) => (
              <ResultRow key={r.trip.id} r={r} params={params} />
            ))}
          </ul>
          <div className="mt-6">
            <WatchRoute
              key={routeKey}
              params={params}
              from={cityName(params.originCityId)}
              to={cityName(params.destinationCityId)}
              empty={false}
            />
          </div>
        </>
      )}
    </>
  )
}
