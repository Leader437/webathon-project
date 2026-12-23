import { useNavigate, useSearchParams } from 'react-router-dom'
import { ListSkeleton, PageHeader, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { addDays } from '@/lib/format'
import { applyServerErrors, todayPk } from '@/lib/validation'
import { useCreateTrip, useTrip } from './api'
import { TripForm, tripToForm, type TripFormIn } from './TripForm'

/** `?copy=<tripId>` repeats an old trip; `?from=&to=&date=` starts from a route shippers wait on. */
export function PostTripPage() {
  const [sp] = useSearchParams()
  const copyId = sp.get('copy') ?? ''
  const source = useTrip(copyId, { enabled: Boolean(copyId) })
  const createTrip = useCreateTrip()
  const toast = useToast()
  const navigate = useNavigate()
  const today = todayPk()

  if (copyId && source.isPending) return <ListSkeleton rows={2} />

  let initial: Partial<TripFormIn> | undefined
  if (source.data) {
    // Most carriers run a route weekly, so suggest the same weekday when it is still ahead.
    const nextWeek = addDays(source.data.departureDate, 7)
    initial = { ...tripToForm(source.data), departureDate: nextWeek >= today ? nextWeek : today }
  } else if (sp.get('from') && sp.get('to')) {
    const date = sp.get('date') ?? today
    initial = {
      stops: [{ cityId: Number(sp.get('from')) }, { cityId: Number(sp.get('to')) }],
      departureDate: date >= today ? date : today,
    }
  }

  return (
    <>
      <PageHeader
        title={source.data ? 'Post this trip again' : 'Post a return trip'}
        subtitle={
          source.data
            ? 'Everything is filled in from last time. Check the date and the rate.'
            : 'Shippers on your route can book the free space by the kilo.'
        }
      />
      <TripForm
        initial={initial}
        submitLabel="Post return trip"
        pending={createTrip.isPending}
        onSubmit={(input, setError) =>
          createTrip.mutate(input, {
            onSuccess: (trip) => {
              toast.success('Return trip posted')
              navigate(`/app/my-trips/${trip.id}`)
            },
            onError: (error) => {
              if (!applyServerErrors(error, setError)) toast.error(errorMessage(error))
            },
          })
        }
      />
    </>
  )
}
