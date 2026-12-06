import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'motion/react'
import { ArrowRight, BadgeCheck, MapPin, PackageCheck, Scale } from 'lucide-react'
import { ROUTES, estimate } from './estimate'
import { SearchFrame } from './frames'
import { Accent, EASE, Reveal, RevealWords, TextRevealScroll, useCountUp } from './primitives'
import { CostVisual, LiveCard, PriceVisual, StruckLine, TrackVisual } from './visuals'

/** Perspective road with lane marks running toward the viewer, plus headlight glow. */
export function NightRoad({ className = 'inset-0' }: { className?: string }) {
  return (
    <div className={`mk-road ${className}`} aria-hidden="true">
      <div className="absolute top-[18%] left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,198,144,0.45),transparent_70%)]" />
      <div className="absolute top-[42%] left-1/2 h-[260px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,198,144,0.22),transparent_70%)]" />
      <div className="mk-road-plane">
        <div className="mk-road-grid" />
        <div className="mk-road-edges" />
        <div className="mk-road-lanes" />
      </div>
    </div>
  )
}

export function HeroSection() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const copyY = useTransform(scrollYProgress, [0, 0.5], [0, -60])
  const copyOpacity = useTransform(scrollYProgress, [0, 0.4], [1, 0])
  const rotate = useTransform(scrollYProgress, [0, 0.5], [32, 0])
  const scale = useTransform(scrollYProgress, [0, 0.5], [0.88, 1])
  const lift = useTransform(scrollYProgress, [0, 0.5], [60, 0])

  return (
    <section ref={ref} className="mk-night relative overflow-hidden" data-nav-tone="night">
      <NightRoad className="inset-x-0 top-0 h-[100svh] min-h-[640px]" />
      <div
        className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-b from-transparent to-[#183630]"
        aria-hidden="true"
      />
      <div className="mk-grid-night absolute inset-0 opacity-50" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-5 pt-28 sm:px-8 md:pt-36">
        <motion.div
          style={{ y: copyY, opacity: copyOpacity }}
          className="mx-auto flex max-w-5xl flex-col items-center text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className="inline-flex items-center gap-2.5 rounded-full border border-[#E5C690]/25 bg-[#1C3D36]/85 py-1.5 pr-4 pl-1.5"
          >
            <span className="rounded-full bg-[#E5C690] px-2.5 py-0.5 text-[11px] font-bold text-[#183630]">
              Return trips
            </span>
            <span className="text-[13px] font-medium text-[#E3DAC9]/80">
              Part-load freight across Pakistan, by the kilo
            </span>
          </motion.div>

          <h1 className="mk-display mt-7 text-[#F5F0E6]">
            <RevealWords
              delay={0.2}
              lines={['Ship by the kilo', 'on trucks heading home.']}
              lineClassNames={['', 'text-[#E5C690]']}
            />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
            className="mk-lede mx-auto mt-7 max-w-xl text-[#E3DAC9]/70"
          >
            800 kg from Multan to Karachi costs about Rs 5,200 in shared space, against roughly Rs
            62,000 for a whole truck (estimate). Carriers fill the empty return leg, shippers pay
            only for their weight.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
            className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
          >
            <Link to="/register" className="mk-btn mk-btn-amber w-full sm:w-auto">
              Find truck space <ArrowRight className="size-4" />
            </Link>
            <Link to="/register" className="mk-btn mk-btn-ghost-dark w-full sm:w-auto">
              Post a return trip
            </Link>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.7, ease: EASE }}
          className="relative mt-16 pb-20 [perspective:1600px] md:mt-24 md:pb-28"
        >
          <motion.div
            style={{ rotateX: rotate, scale, y: lift, transformOrigin: 'center top' }}
            className="relative mx-auto max-w-5xl will-change-transform"
          >
            <div className="mk-shot">
              <SearchFrame />
            </div>

            <div className="mk-chip mk-float absolute top-[16%] -left-3 hidden md:flex lg:-left-12">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#E5C690]/15 text-[#E5C690]">
                <Scale className="size-4" />
              </span>
              <span className="text-left leading-tight">
                <span className="block text-[13px] font-bold">800 kg · Lahore → Karachi</span>
                <span className="block text-[11px] text-[#E3DAC9]/60">
                  3 trucks with space this week
                </span>
              </span>
            </div>
            <div className="mk-chip mk-float-slow absolute top-[48%] -right-3 hidden md:flex lg:-right-12">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#6FA08C]/15 text-[#6FA08C]">
                <MapPin className="size-4" />
              </span>
              <span className="text-left leading-tight">
                <span className="block text-[13px] font-bold">Checked in at Multan</span>
                <span className="block text-[11px] text-[#E3DAC9]/60">
                  Tracking link updates itself
                </span>
              </span>
            </div>
            <div className="mk-chip mk-float absolute bottom-[8%] left-[6%] hidden lg:flex">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#A8C3B5]/15 text-[#A8C3B5]">
                <BadgeCheck className="size-4" />
              </span>
              <span className="text-left leading-tight">
                <span className="block text-[13px] font-bold">Delivered with code 4 8 2 9 1 6</span>
                <span className="block text-[11px] text-[#E3DAC9]/60">Photo proof attached</span>
              </span>
            </div>
          </motion.div>
          <p className="mk-eyebrow mt-6 text-center text-[#E3DAC9]/40">
            Live product view · example trips
          </p>
        </motion.div>
      </div>
    </section>
  )
}

const marquee = [
  'Lahore → Karachi',
  'Multan → Sukkur',
  'Faisalabad → Islamabad',
  'Sialkot → Peshawar',
  'Pay per kilo',
  'Ordered-route matching',
  'No overbooking',
  'Suggested rates',
  'Check-in tracking',
  'Delivery code + photo',
  'Urdu city names',
  'Shehzore to 22-wheeler',
]

export function MarqueeSection() {
  const row = [...marquee, ...marquee]
  return (
    <section
      className="mk-night relative py-7"
      data-nav-tone="night"
      aria-label="What WapsiLoad covers"
    >
      <div className="mk-marquee overflow-hidden">
        <div className="mk-marquee-track">
          {row.map((item, i) => (
            <span
              key={i}
              className="flex shrink-0 items-center gap-8 pr-8 text-lg font-bold tracking-tight text-[#E3DAC9]/55 sm:text-xl"
              style={{ fontVariationSettings: "'wdth' 112" }}
              aria-hidden={i >= marquee.length}
            >
              {item}
              <span className="text-[#E5C690]/70">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Interactive estimate: pick a route, drag the weight, see shared price vs a whole truck. */
function SavingsCalculator() {
  const [routeId, setRouteId] = useState(ROUTES[0].id)
  const [kg, setKg] = useState(800)
  const e = estimate(routeId, kg)
  const sharedRef = useCountUp(e.shared)
  const fullRef = useCountUp(e.fullTruck)
  const savedRef = useCountUp(e.saved)
  const pct = ((kg - 100) / (5000 - 100)) * 100
  const bedFill = Math.min(kg / 18000, 1)

  return (
    <div
      id="calculator"
      className="mk-night relative scroll-mt-28 overflow-hidden rounded-[28px] p-6 sm:p-10"
    >
      <div className="mk-grid-night absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="absolute -top-24 -right-24 size-80 rounded-full bg-[radial-gradient(circle,rgba(229,198,144,0.22),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col gap-7">
          <div>
            <p className="mk-eyebrow text-[#E5C690]">Try it</p>
            <h3 className="mk-h3 mt-3 text-[#F5F0E6]">What would your load cost?</h3>
          </div>
          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-[#E3DAC9]/80">Route</legend>
            <div className="flex flex-wrap gap-2">
              {ROUTES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRouteId(r.id)}
                  aria-pressed={routeId === r.id}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    routeId === r.id
                      ? 'border-[#E5C690] bg-[#E5C690] text-[#183630]'
                      : 'border-white/15 text-[#E3DAC9]/80 hover:border-white/35'
                  }`}
                >
                  {r.from.name} → {r.to.name}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <label htmlFor="mk-kg" className="text-sm font-semibold text-[#E3DAC9]/80">
                Weight
              </label>
              <span className="figures text-2xl text-white">{kg.toLocaleString('en-PK')} kg</span>
            </div>
            <input
              id="mk-kg"
              type="range"
              min={100}
              max={5000}
              step={50}
              value={kg}
              onChange={(ev) => setKg(Number(ev.target.value))}
              className="mk-range"
              style={{ ['--fill' as string]: `${pct}%` }}
            />
            <div className="figures mt-2 flex justify-between text-xs text-[#E3DAC9]/45">
              <span>100 kg</span>
              <span>5,000 kg</span>
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm text-[#E3DAC9]/60">
              Your share of a returning 10-wheeler (18 t)
            </p>
            <div className="relative h-12 overflow-hidden rounded-[6px] border border-white/15 bg-white/[0.04]">
              <div
                className="absolute inset-y-0 left-0 rounded-r-[3px] bg-[#E5C690] transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ width: `${Math.max(bedFill * 100, 1.5)}%` }}
              />
              <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_calc(100%/36-1px),rgba(255,255,255,0.08)_calc(100%/36-1px)_calc(100%/36))]" />
            </div>
          </div>
        </div>

        <div
          className="flex flex-col justify-between gap-6 rounded-[22px] bg-[#ECE4D5] p-6 text-[#10261F] sm:p-8"
          aria-live="polite"
        >
          <div>
            <p className="text-sm font-semibold text-[#5A6660]">
              {e.route.from.name} to {e.route.to.name} · about{' '}
              <span className="figures">{e.km.toLocaleString('en-PK')}</span> km
            </p>
            <p className="mt-6 text-sm text-[#5A6660]">You pay, shared space (estimate)</p>
            <p className="figures text-5xl text-[#10261F] sm:text-6xl">
              Rs <span ref={sharedRef}>{e.shared.toLocaleString('en-PK')}</span>
            </p>
            <p className="figures mt-1 text-sm text-[#5A6660]">
              {kg.toLocaleString('en-PK')} kg × Rs {e.ratePerKg}/kg
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#10261F]/10 pt-5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-[#5A6660]">Whole {e.truckName}, estimated</span>
              <span className="figures text-lg text-[#5A6660] line-through decoration-[#D2382A]">
                ~Rs <span ref={fullRef}>{e.fullTruck.toLocaleString('en-PK')}</span>
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-bold text-[#183630]">You keep, estimated</span>
              <span className="figures text-2xl text-[#183630]">
                ~Rs <span ref={savedRef}>{e.saved.toLocaleString('en-PK')}</span>
              </span>
            </div>
            <Link to="/register" className="mk-btn mk-btn-ink mt-3 w-full">
              Find space for {kg.toLocaleString('en-PK')} kg <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

const shifts = [
  {
    visual: CostVisual,
    from: 'Hiring a whole truck for 800 kg',
    to: 'Paying only for the kilos you send',
  },
  {
    visual: PriceVisual,
    from: 'Calling brokers to haggle a rate',
    to: 'Seeing the price before you request',
  },
  {
    visual: TrackVisual,
    from: 'Phoning the driver for an update',
    to: 'A tracking link that moves with each check-in',
  },
]

export function IntroSection() {
  return (
    <section
      className="mk-paper relative overflow-hidden px-5 py-24 sm:px-8 md:py-36"
      data-nav-tone="paper"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#183630]/20 bg-[#DDE6E1] px-3.5 py-1 text-[12px] font-semibold tracking-wide text-[#183630]">
              <PackageCheck className="size-3.5" /> Why WapsiLoad
            </span>
          </Reveal>
          <h2 className="mk-h2 mt-5 text-balance text-[#10261F]">
            <TextRevealScroll>
              Trucks come home with empty space. <Accent>Your goods fit in it.</Accent>
            </TextRevealScroll>
          </h2>
          <Reveal delay={0.12}>
            <p className="mk-lede mx-auto mt-5 max-w-xl text-[#5A6660]">
              A truck that delivers to Karachi often drives back half empty. WapsiLoad lists that
              free space by the kilo, so a small business can send 300 kg without paying for 10
              tonnes.
            </p>
          </Reveal>
        </div>

        <Reveal className="mx-auto mt-14 max-w-6xl md:mt-16" delay={0.1}>
          <SavingsCalculator />
        </Reveal>

        <div className="mt-16 grid grid-cols-1 gap-4 md:mt-20 md:grid-cols-3">
          {shifts.map((s, i) => {
            const Visual = s.visual
            return (
              <Reveal key={s.from} delay={0.08 + i * 0.08} y={20} className="h-full">
                <LiveCard className="h-full">
                  <Visual />
                  <div className="mk-tile-body">
                    <StruckLine>{s.from}</StruckLine>
                    <p className="mt-2 text-[16px] font-semibold leading-snug text-[#10261F]">
                      {s.to}
                    </p>
                  </div>
                </LiveCard>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
