import { useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BadgeCheck, Handshake, MapPinned, Route, Search, ShieldCheck, Truck } from 'lucide-react'
import { AcceptFrame, DeliverFrame, QuoteFrame, SearchFrame, TrackFrame } from './frames'
import { Accent, EASE, Eyebrow, Reveal, TextRevealScroll } from './primitives'
import {
  CapacityVisual,
  CodeVisual,
  DashboardVisual,
  LinkVisual,
  LiveCard,
  PhotoVisual,
  RateVisual,
  RouteOrderVisual,
  UrduVisual,
} from './visuals'

const modules: {
  icon: ComponentType<{ className?: string }>
  tag: string
  title: string
  body: string
  points: string[]
  Frame: ComponentType
}[] = [
  {
    icon: Search,
    tag: 'Find space',
    title: 'Every truck already making your trip.',
    body: 'Enter two cities, a date and your weight. You see each truck that passes your pickup before your drop-off and still has room, cheapest first.',
    points: [
      'Matches stops in route order',
      '± days flexibility',
      'Only trucks with enough free kg',
    ],
    Frame: SearchFrame,
  },
  {
    icon: Handshake,
    tag: 'Request',
    title: 'The price is on the screen before you ask.',
    body: 'Your weight times the carrier’s rate, next to what a whole truck would cost. Add the goods, addresses and the receiver, then send the request.',
    points: ['Per-kg price', 'Whole-truck estimate', 'Receiver gets the delivery code'],
    Frame: QuoteFrame,
  },
  {
    icon: Truck,
    tag: 'Accept',
    title: 'Carriers say yes, and the space is held.',
    body: 'The carrier sees each request with what they will earn. Accepting reserves the kilos at once, so two shippers can never be promised the same space.',
    points: ['Earnings after the 5% fee', 'Live load bar', 'No overbooking'],
    Frame: AcceptFrame,
  },
  {
    icon: MapPinned,
    tag: 'Track',
    title: 'A link anyone can follow.',
    body: 'The driver checks in at each city. Shipper and receiver follow the same public link, which shows the route, the last check-in and the history, and never a phone number.',
    points: ['City check-ins', 'Public link, no login', 'Updates on its own'],
    Frame: TrackFrame,
  },
  {
    icon: BadgeCheck,
    tag: 'Deliver',
    title: 'Closed with the receiver’s code.',
    body: 'At the door the driver enters the 6-digit code from the receiver and takes a photo of the goods. No code, no delivery.',
    points: ['6-digit code', 'Photo proof', 'Payout recorded'],
    Frame: DeliverFrame,
  },
]

export function ProductTourSection() {
  const [active, setActive] = useState(0)
  const ActiveFrame = modules[active].Frame
  return (
    <section
      id="product"
      className="mk-paper relative scroll-mt-28 px-5 pb-24 sm:px-8 md:pb-36"
      data-nav-tone="paper"
    >
      <div className="mx-auto max-w-7xl border-t border-ink/10 pt-24 md:pt-32">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="02" label="The product" />
            </Reveal>
            <h2 className="mk-h2 mt-6">
              <TextRevealScroll>
                From empty space to <Accent>delivered goods.</Accent>
              </TextRevealScroll>
            </h2>
          </div>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <p className="mk-lede text-muted">
              These are live screens from the app. Scroll through the five steps every load goes
              through.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-10 lg:mt-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            {modules.map((m, i) => {
              const Icon = m.icon
              const on = active === i
              return (
                <motion.div
                  key={m.tag}
                  onViewportEnter={() => setActive(i)}
                  viewport={{ amount: 0.55, margin: '-20% 0px -20% 0px' }}
                  className="flex flex-col justify-center py-10 lg:min-h-[70vh] lg:py-16"
                >
                  <div
                    className={`transition-opacity duration-500 lg:opacity-35 ${on ? 'lg:!opacity-100' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex size-10 items-center justify-center rounded-2xl transition-colors duration-500 ${
                          on ? 'bg-ink text-marigold' : 'bg-ink/[0.06] text-lacquer'
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="mk-eyebrow text-lacquer">
                        Step {i + 1} · {m.tag}
                      </span>
                    </div>
                    <h3 className="mk-h3 mt-5 text-ink">{m.title}</h3>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">{m.body}</p>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {m.points.map((p) => (
                        <li
                          key={p}
                          className="rounded-full border border-ink/10 bg-white px-3 py-1.5 text-[12px] font-semibold text-ink"
                        >
                          {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mk-shot-light mt-8 lg:hidden">
                    <m.Frame />
                  </div>
                </motion.div>
              )
            })}
          </div>

          <div className="hidden lg:col-span-7 lg:block">
            <div className="sticky top-28">
              <div className="relative">
                <div
                  className="absolute -inset-8 -z-10 rounded-[48px] bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-ember)_25%,transparent),transparent_70%)]"
                  aria-hidden="true"
                />
                <div className="mk-shot-light relative min-h-[430px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={active}
                      initial={{ opacity: 0, y: 16, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.45, ease: EASE }}
                    >
                      <ActiveFrame />
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="mt-5 flex items-center gap-2" aria-hidden="true">
                  {modules.map((m, i) => (
                    <span
                      key={m.tag}
                      className={`h-1 rounded-full transition-all duration-500 ${active === i ? 'w-10 bg-ink' : 'w-4 bg-ink/15'}`}
                    />
                  ))}
                  <span className="mk-eyebrow ml-3 text-muted">{modules[active].tag}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const principles = [
  {
    title: 'Nothing is booked until the carrier accepts',
    body: 'A request holds no space. The carrier decides which loads fit their trip.',
  },
  {
    title: 'Accepting reserves the kilos at once',
    body: 'Capacity is checked and held in one step, so a truck is never overbooked.',
  },
  {
    title: 'The receiver’s code closes the job',
    body: 'Delivery needs the code the receiver holds and a photo of the goods.',
  },
]

export function BothEndsSection() {
  return (
    <section
      className="mk-night relative overflow-hidden px-5 py-24 sm:px-8 md:py-36"
      data-nav-tone="night"
    >
      <div className="mk-grid-night absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-16">
        <Reveal className="relative lg:col-span-6">
          <div
            className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-ember)_45%,transparent),transparent_70%)]"
            aria-hidden="true"
          />
          <div className="mk-shot relative">
            <AcceptFrame />
          </div>
        </Reveal>
        <div className="lg:col-span-6">
          <Reveal>
            <Eyebrow index="03" label="Built for both ends of the truck" tone="dark" />
          </Reveal>
          <h2 className="mk-h2 mt-6 text-night-ink">
            <TextRevealScroll accentClassName="text-marigold">
              Shippers ask. <Accent>Carriers decide.</Accent>
            </TextRevealScroll>
          </h2>
          <Reveal delay={0.1}>
            <p className="mk-lede mt-6 max-w-lg text-night-ink-2/65">
              A carrier knows what fits on their truck and their route. WapsiLoad gives them the
              request, the earnings and the load bar, and lets them choose.
            </p>
          </Reveal>
          <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
            {principles.map((p, i) => (
              <Reveal key={p.title} delay={0.1 + i * 0.08} y={16}>
                <div className="flex gap-5 py-5">
                  <span className="figures text-sm text-marigold">0{i + 1}</span>
                  <div>
                    <p className="text-[16px] font-bold text-night-ink">{p.title}</p>
                    <p className="mt-1 text-[14px] text-night-ink-2/60">{p.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/** Pakistan's main freight corridors as an abstract map, with trucks travelling them. */
function CorridorMap() {
  const pts: Record<string, [number, number]> = {
    Peshawar: [70, 40],
    Islamabad: [118, 52],
    Lahore: [190, 110],
    Faisalabad: [150, 128],
    Multan: [128, 190],
    Sukkur: [88, 300],
    Karachi: [40, 400],
    Quetta: [22, 230],
  }
  const roads = [
    ['Peshawar', 'Islamabad', 'Lahore'],
    ['Lahore', 'Faisalabad', 'Multan', 'Sukkur', 'Karachi'],
    ['Quetta', 'Sukkur'],
  ]
  const path = (r: string[]) =>
    r.map((c, i) => `${i ? 'L' : 'M'} ${pts[c][0]} ${pts[c][1]}`).join(' ')
  return (
    <svg viewBox="0 0 240 430" className="h-full w-full" aria-hidden="true">
      {roads.map((r) => (
        <g key={r.join()}>
          <path
            d={path(r)}
            fill="none"
            stroke="color-mix(in srgb, var(--color-night-ink-2) 18%, transparent)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={path(r)}
            fill="none"
            stroke="var(--color-marigold)"
            strokeWidth="2"
            strokeLinecap="round"
            className="mk-flow-dash"
          />
        </g>
      ))}
      {Object.entries(pts).map(([name, [x, y]]) => (
        <g key={name}>
          <circle
            cx={x}
            cy={y}
            r="5"
            fill="var(--color-night)"
            stroke="var(--color-teal)"
            strokeWidth="2.5"
          />
          <text
            x={x + 9}
            y={y + 4}
            fill="color-mix(in srgb, var(--color-night-ink) 85%, transparent)"
            fontSize="11"
            fontWeight="600"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  )
}

const tiles = [
  {
    visual: RouteOrderVisual,
    title: 'Matching follows the road',
    body: 'Your pickup has to come before your drop-off on the truck’s own route, so goods only ride in the right direction.',
  },
  {
    visual: CapacityVisual,
    title: 'No overbooking',
    body: 'Space is checked and reserved in one step when a carrier accepts. A full truck refuses the next request.',
  },
  {
    visual: RateVisual,
    title: 'Suggested rates',
    body: 'Carriers get a per-kg rate from distance and truck type, with a fair range around it.',
  },
  {
    visual: CodeVisual,
    title: 'Delivery code',
    body: 'Only the shipper and receiver see the 6-digit code. Carriers never do.',
  },
  {
    visual: PhotoVisual,
    title: 'Photo proof',
    body: 'Each delivery keeps a compressed photo of the goods at the door.',
  },
  {
    visual: LinkVisual,
    title: 'Public tracking link',
    body: 'Share it on WhatsApp. It shows the route and check-ins, never phone numbers.',
  },
  {
    visual: UrduVisual,
    title: 'Cities in English and Urdu',
    body: 'Every stop shows both names, so drivers and receivers read the same route.',
  },
  {
    visual: DashboardVisual,
    title: 'Dashboards for both sides',
    body: 'Carriers see earnings and load; shippers see spend and what sharing saved.',
  },
]

export function FeaturesBento() {
  return (
    <section
      id="features"
      className="mk-paper relative scroll-mt-28 px-5 py-24 sm:px-8 md:py-36"
      data-nav-tone="paper"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl">
          <Reveal>
            <Eyebrow index="04" label="Everything else" />
          </Reveal>
          <h2 className="mk-h2 mt-6">
            <TextRevealScroll>
              Everything a load needs, <Accent>from pickup to proof.</Accent>
            </TextRevealScroll>
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 md:mt-20 md:grid-cols-2 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, ease: EASE }}
            className="mk-night relative min-h-[34rem] overflow-hidden rounded-[28px] sm:min-h-[28rem] md:col-span-2 lg:col-span-6 lg:row-span-2"
          >
            <div className="mk-grid-night absolute inset-0 opacity-70" aria-hidden="true" />
            <div className="absolute inset-x-6 top-6 h-[52%] sm:inset-x-auto sm:inset-y-6 sm:right-4 sm:h-auto sm:w-[58%]">
              <CorridorMap />
            </div>
            <div className="relative flex h-full flex-col justify-end p-7 sm:p-9">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white">
                <Route className="size-3.5" /> 76 cities
              </span>
              <h3 className="mk-h3 mt-4 max-w-[14rem] text-white">
                On the corridors trucks already run.
              </h3>
              <p className="mt-2 max-w-[15rem] text-[15px] leading-relaxed text-white/70">
                Karachi to Peshawar and the cities in between.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, delay: 0.08, ease: EASE }}
            className="relative overflow-hidden rounded-[28px] bg-night p-7 text-white sm:p-8 md:col-span-2 lg:col-span-6"
          >
            <div
              className="absolute -top-20 -right-16 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-ember)_35%,transparent),transparent_70%)]"
              aria-hidden="true"
            />
            <div className="relative">
              <span className="mk-eyebrow text-amber-soft">Security</span>
              <h3 className="mk-h3 mt-3">Your account, your loads, nobody else’s.</h3>
              <div className="mt-6 grid gap-2 text-[13px] sm:grid-cols-3">
                {[
                  'Session in a secure cookie',
                  'Carriers and shippers see only their own jobs',
                  'Phone numbers shared after acceptance',
                ].map((t) => (
                  <div
                    key={t}
                    className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-3 py-2.5"
                  >
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-soft" />
                    {t}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {tiles.map((t, i) => {
            const Visual = t.visual
            return (
              <motion.div
                key={t.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.8, delay: 0.08 + (i % 3) * 0.06, ease: EASE }}
                className={i < 2 ? 'lg:col-span-3' : 'lg:col-span-4'}
              >
                <LiveCard className="h-full">
                  <Visual />
                  <div className="mk-tile-body mt-auto">
                    <h3 className="text-[18px] font-bold tracking-tight text-ink">{t.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted">{t.body}</p>
                  </div>
                </LiveCard>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
