// Live product UI for the landing page, built from the app's own components so the page shows the
// real thing instead of screenshots. Decorative copies: the meaning is carried by the section text.
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Camera, Check, MapPin, Search } from 'lucide-react'
import { LoadBar } from '@/components/domain/LoadBar'
import { RouteInline, RouteLine, type RouteStopView } from '@/components/domain/RouteLine'
import { ShipmentStatusPill, TripStatusPill } from '@/components/domain/StatusPill'
import type { City } from '@/types/api'

const city = (id: number, name: string, nameUr: string): City => ({
  id,
  name,
  nameUr,
  province: '',
  latitude: 0,
  longitude: 0,
})
const LHE = city(10, 'Lahore', 'لاہور')
const MUX = city(7, 'Multan', 'ملتان')
const SKR = city(4, 'Sukkur', 'سکھر')
const KHI = city(1, 'Karachi', 'کراچی')
const ISB = city(14, 'Islamabad', 'اسلام آباد')
const FSD = city(9, 'Faisalabad', 'فیصل آباد')

const stops = (cities: City[], from?: number, to?: number): RouteStopView[] =>
  cities.map((c, i) => ({
    key: c.id,
    city: c,
    inSegment: from === undefined ? undefined : i >= from && i <= (to ?? cities.length - 1),
    isPickup: i === from,
    isDrop: i === to,
  }))

function FrameHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-dust bg-sheet px-5 py-4">
      <div>
        <p className="font-display text-lg text-ink">{title}</p>
        <p className="text-xs text-muted">{sub}</p>
      </div>
      <span className="flex items-center gap-1.5 rounded-full bg-limewash px-3 py-1 text-xs font-semibold text-muted">
        <span className="size-1.5 rounded-full bg-lacquer" /> Live
      </span>
    </div>
  )
}

const results = [
  {
    cities: [LHE, MUX, SKR, KHI],
    meta: 'Tue 8 Dec · 22-wheeler · 14 trips done',
    cap: 12000,
    booked: 4200,
    price: 'Rs 5,200',
    rate: 'Rs 6.5/kg',
    save: '~Rs 81,600',
  },
  {
    cities: [ISB, LHE, MUX, KHI],
    meta: 'Thu 10 Dec · Mazda · 9 trips done',
    cap: 3000,
    booked: 800,
    price: 'Rs 11,200',
    rate: 'Rs 14/kg',
    save: '~Rs 75,600',
  },
  {
    cities: [LHE, FSD, MUX, KHI],
    meta: 'Fri 11 Dec · 10-wheeler · 21 trips done',
    cap: 8000,
    booked: 6100,
    price: 'Rs 6,000',
    rate: 'Rs 7.5/kg',
    save: '~Rs 80,800',
  },
]

/** Search results for Lahore → Karachi, 800 kg. */
export function SearchFrame({ compact = false }: { compact?: boolean }) {
  return (
    <div className="text-left text-ink">
      <FrameHeader
        title="Find space on a truck"
        sub="Trucks passing both cities, in the right order"
      />
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
          {['Lahore', 'Karachi', '800 kg'].map((v, i) => (
            <span
              key={v}
              className={`rounded-[6px] border border-dust bg-sheet px-3 py-2 text-sm ${i === 2 ? 'figures' : 'font-semibold'}`}
            >
              {v}
            </span>
          ))}
          <span className="flex items-center justify-center gap-1.5 rounded-[6px] bg-lacquer px-4 py-2 text-sm font-semibold text-white">
            <Search className="size-4" /> Find trucks
          </span>
        </div>
        {results.slice(0, compact ? 2 : 3).map((r, i) => (
          <motion.div
            key={r.meta}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15 + i * 0.12 }}
            className="flex flex-col gap-3 rounded-[10px] border border-dust bg-sheet p-4 sm:flex-row sm:items-center sm:gap-6"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <RouteInline stops={stops(r.cities, r.cities.indexOf(LHE), r.cities.indexOf(KHI))} />
              <p className="figures text-xs text-muted">{r.meta}</p>
              <LoadBar capacityKg={r.cap} bookedKg={r.booked} size="sm" />
            </div>
            <div className="flex items-end justify-between gap-3 sm:w-36 sm:flex-col sm:items-end">
              <div className="sm:text-right">
                <p className="figures text-xl text-ink">{r.price}</p>
                <p className="figures text-xs text-muted">{r.rate}</p>
              </div>
              <span className="rounded-full bg-lacquer-50 px-2.5 py-0.5 text-xs font-semibold text-lacquer">
                Save {r.save}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

/** The booking form's price panel. */
export function QuoteFrame() {
  return (
    <div className="text-left text-ink">
      <FrameHeader title="Request space" sub="Lahore to Karachi · 22-wheeler trailer" />
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="flex flex-col gap-3 text-sm">
          {[
            ['Goods', 'Textiles: 20 cartons'],
            ['Weight', '800 kg'],
            ['Pickup', 'Shah Alam Market'],
            ['Receiver', 'Bilal Ahmed'],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="text-xs font-semibold text-muted">{k}</p>
              <p className="rounded-[6px] border border-dust bg-sheet px-3 py-2 font-semibold">
                {v}
              </p>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 rounded-[10px] border border-dust bg-sheet p-4">
          <p className="font-bold">Price</p>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">800 kg × Rs 6.5</span>
            <span className="figures text-2xl">Rs 5,200</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-dust pt-3">
            <span className="text-sm text-muted">Whole truck, estimated</span>
            <span className="figures text-muted line-through decoration-chili">~Rs 86,800</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-lacquer">You save, estimated</span>
            <span className="figures text-xl text-lacquer">~Rs 81,600</span>
          </div>
          <span className="mt-auto rounded-[6px] bg-lacquer py-2.5 text-center text-sm font-semibold text-white">
            Request booking
          </span>
        </div>
      </div>
    </div>
  )
}

/** A booking request that the carrier accepts; the load bar moves from requested to booked. */
export function AcceptFrame({ cycle = true }: { cycle?: boolean }) {
  const reduce = useReducedMotion()
  const [accepted, setAccepted] = useState(false)
  useEffect(() => {
    if (reduce || !cycle) return
    const t = window.setInterval(() => setAccepted((v) => !v), 2600)
    return () => window.clearInterval(t)
  }, [reduce, cycle])
  const shown = reduce ? true : accepted
  return (
    <div className="text-left text-ink">
      <FrameHeader
        title="Lahore — Multan — Sukkur — Karachi"
        sub="Tue 8 Dec · LES-3883 · Rs 6.5/kg"
      />
      <div className="flex flex-col gap-4 p-5">
        <div className="rounded-[10px] border border-dust bg-sheet p-4">
          <LoadBar
            capacityKg={12000}
            bookedKg={shown ? 5000 : 4200}
            pendingKg={shown ? 0 : 800}
            size="lg"
          />
        </div>
        <div className="flex flex-col gap-3 rounded-[10px] border border-dust bg-sheet p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="font-bold">Malik Textiles</p>
              <ShipmentStatusPill status={shown ? 'ACCEPTED' : 'REQUESTED'} />
            </div>
            <p className="text-sm text-muted">800 kg of textiles · Lahore to Karachi</p>
            <p className="text-sm">
              You earn <span className="figures text-lacquer">Rs 4,940</span>
            </p>
          </div>
          <div className="flex gap-2">
            <span className="rounded-[6px] border border-dust px-3 py-2 text-sm font-semibold text-chili">
              Reject
            </span>
            <motion.span
              animate={shown ? { scale: [1, 0.93, 1] } : { scale: 1 }}
              transition={{ duration: 0.35 }}
              className={`rounded-[6px] px-4 py-2 text-sm font-semibold transition-colors ${shown ? 'bg-lacquer text-white' : 'bg-limewash text-ink'}`}
            >
              {shown ? 'Accepted' : 'Accept'}
            </motion.span>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Public tracking: passed stops, current check-in, next stops. */
export function TrackFrame() {
  const route: RouteStopView[] = [
    {
      key: 1,
      city: LHE,
      isPickup: true,
      inSegment: true,
      passed: true,
      meta: 'Picked up · 8 Dec, 7:10 am',
    },
    {
      key: 2,
      city: MUX,
      inSegment: true,
      passed: true,
      current: true,
      meta: 'Checked in · 8 Dec, 1:40 pm',
    },
    { key: 3, city: SKR, inSegment: true },
    { key: 4, city: KHI, isDrop: true, inSegment: true },
  ]
  return (
    <div className="text-left text-ink">
      <FrameHeader title="Shipment WL-N48IVY" sub="Anyone with the link can follow it" />
      <div className="grid gap-4 p-5 sm:grid-cols-[1fr_1fr]">
        <div className="rounded-[10px] border border-dust bg-sheet p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShipmentStatusPill status="IN_TRANSIT" />
            <span className="text-xs text-muted">Last seen in Multan</span>
          </div>
          <RouteLine stops={route} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-[10px] border border-marigold bg-marigold-50 p-4 text-sm">
            <p className="font-bold">Have your delivery code ready</p>
            <p className="text-muted">Give it to the driver only after checking the goods.</p>
          </div>
          <div className="rounded-[10px] border border-dust bg-sheet p-4 text-sm">
            <p className="mb-2 font-bold">Check-ins</p>
            {[
              ['Multan', '1:40 pm'],
              ['Lahore', '7:10 am'],
            ].map(([c, t]) => (
              <p
                key={c}
                className="flex items-center justify-between border-t border-dust py-2 first:border-0"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="size-4 text-cobalt" />
                  {c}
                </span>
                <span className="figures text-muted">{t}</span>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Delivery: the receiver's code fills in, then the job closes. */
export function DeliverFrame() {
  const reduce = useReducedMotion()
  const code = '482916'
  const [n, setN] = useState(reduce ? 6 : 0)
  useEffect(() => {
    if (reduce) return
    const t = window.setInterval(() => setN((v) => (v >= 9 ? 0 : v + 1)), 450)
    return () => window.clearInterval(t)
  }, [reduce])
  const filled = Math.min(n, 6)
  const done = filled === 6
  return (
    <div className="text-left text-ink">
      <FrameHeader
        title="Confirm delivery · WL-N48IVY"
        sub="Code from Bilal Ahmed and a photo of the goods"
      />
      <div className="flex flex-col gap-5 p-5">
        <div className="flex gap-2">
          {code.split('').map((d, i) => (
            <span
              key={i}
              className={`figures flex h-12 w-10 items-center justify-center rounded-[6px] border text-xl transition-colors ${
                i < filled
                  ? 'border-lacquer bg-sheet text-ink'
                  : 'border-dust bg-sheet text-transparent'
              }`}
            >
              {i < filled ? d : '0'}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 rounded-[10px] border border-dust bg-sheet p-3">
          <span className="flex size-16 items-center justify-center rounded-[6px] bg-gradient-to-br from-[#c9b79a] to-[#8a7458] text-white">
            <Camera className="size-6" />
          </span>
          <div className="text-sm">
            <p className="font-semibold">proof-WL-N48IVY.jpg</p>
            <p className="text-muted">Compressed to 640 KB</p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-[10px] border border-dust bg-sheet p-4">
          <TripStatusPill status={done ? 'COMPLETED' : 'IN_PROGRESS'} />
          <span
            className={`flex items-center gap-2 rounded-[6px] px-4 py-2 text-sm font-semibold transition-colors ${
              done ? 'bg-lacquer text-white' : 'bg-marigold text-ink'
            }`}
          >
            {done && <Check className="size-4" />} {done ? 'Delivered' : 'Confirm delivery'}
          </span>
        </div>
      </div>
    </div>
  )
}
