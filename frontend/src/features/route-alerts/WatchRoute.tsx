import { useState } from 'react'
import { BellRing, Trash2 } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { FormError, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import type { SearchParams } from '@/features/shipments/api'
import { addDays, formatKg, formatTripDate } from '@/lib/format'
import { todayPk } from '@/lib/validation'
import type { RouteAlert } from '@/types/api'
import { useDeleteRouteAlert, useRouteAlerts, useSaveRouteAlert } from './api'

const laterOf = (a: string, b: string) => (a > b ? a : b)

/** After a search: be told when a truck on this route is posted. */
export function WatchRoute({
  params,
  from,
  to,
  empty,
}: {
  params: SearchParams
  from: string
  to: string
  /** No trucks at all, so this becomes the main thing on the page. */
  empty: boolean
}) {
  const alerts = useRouteAlerts()
  const save = useSaveRouteAlert()
  const toast = useToast()
  const today = todayPk()
  const [until, setUntil] = useState(() => addDays(laterOf(params.date, today), 7))
  const watching = alerts.data?.find(
    (a) => a.origin.id === params.originCityId && a.destination.id === params.destinationCityId,
  )

  if (watching)
    return (
      <Panel className="flex items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-lacquer" aria-hidden="true" />
        <p>
          <strong>We are watching this route for you.</strong>{' '}
          <span className="text-muted">
            You get an alert when a truck with {formatKg(watching.weightKg)} free is posted, until{' '}
            {formatTripDate(watching.dateTo)}.
          </span>
        </p>
      </Panel>
    )

  return (
    <Panel>
      <h2 className="text-lg font-bold">
        {empty ? `No trucks from ${from} to ${to} yet` : 'None of these fit?'}
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        {empty
          ? 'Carriers post trips every day. We tell you as soon as one passes both cities with enough space, and carriers see that a load is waiting here.'
          : `We tell you when another truck from ${from} to ${to} is posted.`}
      </p>
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            {
              originCityId: params.originCityId,
              destinationCityId: params.destinationCityId,
              weightKg: params.weightKg,
              dateFrom: laterOf(addDays(params.date, -params.flexDays), today),
              dateTo: until,
            },
            { onSuccess: () => toast.success(`Watching ${from} to ${to}`) },
          )
        }}
      >
        <TextField
          label="Keep watching until"
          type="date"
          min={today}
          max={addDays(today, 90)}
          required
          value={until}
          onChange={(e) => setUntil(e.target.value)}
          wrapperClassName="w-full sm:w-52"
        />
        <Button
          type="submit"
          variant={empty ? 'primary' : 'secondary'}
          icon={<BellRing className="size-4" />}
          loading={save.isPending}
          className="w-full sm:w-auto"
        >
          Tell me when a truck is posted
        </Button>
      </form>
      {save.isError && (
        <div className="mt-3">
          <FormError>{errorMessage(save.error)}</FormError>
        </div>
      )}
    </Panel>
  )
}

function WatchedRoute({ a }: { a: RouteAlert }) {
  const remove = useDeleteRouteAlert()
  const toast = useToast()
  const route = `${a.origin.name} to ${a.destination.name}`
  const date = laterOf(a.dateFrom, todayPk())
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="font-semibold">{route}</p>
        <p className="figures text-sm text-muted">
          {formatKg(a.weightKg)}, {formatTripDate(a.dateFrom)} to {formatTripDate(a.dateTo)}
          {a.matchCount > 0 &&
            `, ${a.matchCount} ${a.matchCount === 1 ? 'truck' : 'trucks'} found so far`}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <ButtonLink
          variant="secondary"
          size="sm"
          to={`/app/search?from=${a.origin.id}&to=${a.destination.id}&date=${date}&kg=${a.weightKg}&flex=5`}
        >
          Search now
        </ButtonLink>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Stop watching ${route}`}
          loading={remove.isPending}
          icon={<Trash2 className="size-4" />}
          onClick={() =>
            remove.mutate(a.id, {
              onSuccess: () => toast.success(`Stopped watching ${route}`),
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        />
      </div>
    </li>
  )
}

/** The shipper's saved routes; nothing until there is one. */
export function WatchedRoutes() {
  const alerts = useRouteAlerts()
  if (!alerts.data?.length) return null
  return (
    <section aria-labelledby="watched-h">
      <h2 id="watched-h" className="mb-3 text-lg font-bold">
        Routes you are watching
      </h2>
      <ul className="divide-y divide-dust rounded-[var(--radius-panel)] border border-dust bg-sheet">
        {alerts.data.map((a) => (
          <WatchedRoute key={a.id} a={a} />
        ))}
      </ul>
    </section>
  )
}
