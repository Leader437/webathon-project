import { Link, useNavigate, useParams } from 'react-router-dom'
import { ErrorState, ListSkeleton, PageHeader, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { applyServerErrors } from '@/lib/validation'
import { useTrip, useTripShipments, useUpdateTrip } from './api'
import { TripForm, tripToForm } from './TripForm'

const COMMITTED = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED']

export function EditTripPage() {
  const { id = '' } = useParams()
  const trip = useTrip(id)
  const shipments = useTripShipments(id)
  const update = useUpdateTrip(id)
  const toast = useToast()
  const navigate = useNavigate()

  if (trip.isPending || shipments.isPending) return <ListSkeleton rows={2} />
  if (trip.isError) return <ErrorState error={trip.error} onRetry={() => void trip.refetch()} />
  if (shipments.isError)
    return <ErrorState error={shipments.error} onRetry={() => void shipments.refetch()} />
  const t = trip.data
  const back = `/app/my-trips/${t.id}`

  return (
    <>
      <Link to={back} className="mb-3 inline-block text-sm font-semibold text-cobalt">
        Back to trip
      </Link>
      <PageHeader
        title="Edit trip"
        subtitle="A new rate applies to new requests. Loads already requested keep the price they saw."
      />
      {t.status !== 'OPEN' ? (
        <Panel>
          <p>Only an open trip can be edited.</p>
        </Panel>
      ) : (
        <TripForm
          initial={tripToForm(t)}
          locks={{
            truck: true,
            route: shipments.data.length > 0,
            date: shipments.data.some((s) => COMMITTED.includes(s.status)),
            bookedKg: t.bookedKg,
          }}
          submitLabel="Save changes"
          pending={update.isPending}
          onSubmit={(v, setError) => {
            const route = v.stopCityIds.join() !== t.stops.map((s) => s.city.id).join()
            update.mutate(
              {
                capacityKg: v.capacityKg,
                ratePerKgPaisa: v.ratePerKgPaisa,
                // The API refuses a date or route on a booked trip, even an unchanged one.
                ...(v.departureDate !== t.departureDate ? { departureDate: v.departureDate } : {}),
                ...(route ? { stopCityIds: v.stopCityIds } : {}),
                driverName: v.driverName ?? null,
                driverPhone: v.driverPhone ?? null,
                notes: v.notes ?? null,
              },
              {
                onSuccess: () => {
                  toast.success('Changes saved')
                  navigate(back)
                },
                onError: (e) => {
                  if (!applyServerErrors(e, setError)) toast.error(errorMessage(e))
                },
              },
            )
          }}
        />
      )}
    </>
  )
}
