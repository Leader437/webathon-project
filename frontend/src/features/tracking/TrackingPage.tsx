import { useParams } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { Brand } from '@/components/domain/Brand'
import { RouteLine } from '@/components/domain/RouteLine'
import { ShipmentStatusPill } from '@/components/domain/StatusPill'
import { ErrorState, ListSkeleton, Panel } from '@/components/ui/States'
import { trackingProofUrl, useTracking } from '@/features/shipments/api'
import { formatTripDate } from '@/lib/format'
import { shipmentStatusLabel, truckTypeShort } from '@/lib/labels'
import { ApiError } from '@/lib/http'

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  return h < 24
    ? `${h} h ago`
    : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
const clock = (iso: string) =>
  new Date(iso).toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  })

export function TrackingPage() {
  const { token = '' } = useParams()
  const tracking = useTracking(token)

  return (
    <div className="min-h-dvh">
      <header className="border-b border-dust bg-sheet">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-4">
          <Brand />
          <span className="text-sm text-muted">Shipment tracking</span>
        </div>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
        {tracking.isPending ? (
          <ListSkeleton rows={2} />
        ) : tracking.isError ? (
          tracking.error instanceof ApiError && tracking.error.statusCode === 404 ? (
            <Panel>
              <h1 className="text-xl font-bold">This tracking link doesn't work</h1>
              <p className="mt-2 text-muted">
                Check that the full link was copied, or ask the sender to share it again.
              </p>
            </Panel>
          ) : (
            <ErrorState error={tracking.error} onRetry={() => void tracking.refetch()} />
          )
        ) : (
          (() => {
            const t = tracking.data
            const pickup = t.route.find((r) => r.isPickup)
            const drop = t.route.find((r) => r.isDrop)
            const last = t.checkIns[0]
            const lastSeq = last ? (t.route.find((r) => r.city.id === last.city.id)?.seq ?? -1) : -1
            const started = ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(t.status)
            const delivered = t.status === 'DELIVERED'
            return (
              <>
                <div className="flex flex-col gap-2">
                  <p className="figures text-sm text-muted">Shipment {t.referenceCode}</p>
                  <h1 className="font-display text-3xl">
                    {pickup?.city.name} — {drop?.city.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3">
                    <ShipmentStatusPill status={t.status} />
                    <span className="text-muted">
                      {delivered && t.deliveredAt
                        ? `Delivered ${clock(t.deliveredAt)}`
                        : last
                          ? `Last seen in ${last.city.name}, ${ago(last.at)}`
                          : `Departs ${formatTripDate(t.departureDate)}`}
                    </span>
                  </div>
                </div>

                {!delivered && (
                  <Panel className="flex items-start gap-3 border-marigold bg-marigold-50">
                    <KeyRound className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <p>
                      <span className="font-semibold">Have your delivery code ready.</span> Give it
                      to the driver only once you have checked the goods.
                    </p>
                  </Panel>
                )}

                <Panel>
                  <h2 className="mb-4 text-lg font-bold">Route</h2>
                  <RouteLine
                    stops={t.route.map((r) => {
                      const ci = t.checkIns.find((c) => c.city.id === r.city.id)
                      return {
                        key: r.seq,
                        city: r.city,
                        inSegment: r.seq >= (pickup?.seq ?? 0) && r.seq <= (drop?.seq ?? 0),
                        isPickup: r.isPickup,
                        isDrop: r.isDrop,
                        passed:
                          delivered || (started && r.seq <= Math.max(lastSeq, pickup?.seq ?? 0)),
                        current:
                          !delivered && started && r.seq === Math.max(lastSeq, pickup?.seq ?? 0),
                        meta: ci ? clock(ci.at) : undefined,
                      }
                    })}
                  />
                  <p className="mt-4 text-sm text-muted">
                    {truckTypeShort[t.truckType]} driven by {t.carrierFirstName}
                  </p>
                </Panel>

                {(t.checkIns.length > 0 || !delivered) && (
                  <Panel>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h2 className="text-lg font-bold">Truck check-ins</h2>
                      {!delivered && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-lacquer-50 px-2.5 py-1 text-xs font-semibold text-lacquer">
                          <span className="relative flex size-2" aria-hidden="true">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-lacquer opacity-60 motion-reduce:hidden" />
                            <span className="relative inline-flex size-2 rounded-full bg-lacquer" />
                          </span>
                          Live
                        </span>
                      )}
                    </div>
                    {t.checkIns.length === 0 ? (
                      <p className="text-sm text-muted">
                        The driver checks in at each city on the way. This page updates by itself.
                      </p>
                    ) : (
                      <ol className="flex flex-col gap-2">
                        {t.checkIns.map((c, i) => (
                          <li key={i} className="flex justify-between gap-3">
                            <span>
                              <span className={i === 0 ? 'font-bold' : 'font-semibold'}>
                                {c.city.name}
                              </span>
                              {c.note && <span className="text-muted"> · {c.note}</span>}
                            </span>
                            <time className="figures shrink-0 text-sm text-muted" dateTime={c.at}>
                              {clock(c.at)}
                            </time>
                          </li>
                        ))}
                      </ol>
                    )}
                  </Panel>
                )}

                <Panel>
                  <h2 className="mb-3 text-lg font-bold">History</h2>
                  <ol className="flex flex-col gap-2">
                    {t.timeline.map((e, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span className="font-semibold">{shipmentStatusLabel[e.status]}</span>
                        <time className="figures text-sm text-muted" dateTime={e.at}>
                          {clock(e.at)}
                        </time>
                      </li>
                    ))}
                  </ol>
                </Panel>

                {t.hasProof && (
                  <Panel>
                    <h2 className="mb-3 text-lg font-bold">Proof of delivery</h2>
                    <img
                      src={trackingProofUrl(token)}
                      alt="Photo taken by the driver at delivery"
                      className="w-full rounded-[var(--radius-control)] object-cover"
                    />
                  </Panel>
                )}
                <p className="text-center text-sm text-muted">This page updates on its own.</p>
              </>
            )
          })()
        )}
      </main>
    </div>
  )
}
