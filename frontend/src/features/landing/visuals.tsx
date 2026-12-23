// Small live diagrams for landing cards (pattern from the Governex landing).
// States: `rest` before scrolling into view, `shown` once in view, `hover` while the card is hovered.
// Decorative only (aria-hidden); the card text carries the meaning.
import type { ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'motion/react'
import { Camera, Check, Lock, MapPin } from 'lucide-react'
import { EASE } from './primitives'

export function LiveCard({ className, children }: { className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? 'shown' : 'rest'}
      whileInView="shown"
      whileHover={reduce ? undefined : 'hover'}
      viewport={{ once: true, amount: 0.45 }}
      className={`mk-tile group ${className ?? ''}`}
    >
      {children}
    </motion.div>
  )
}

export function Stage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mk-stage relative overflow-hidden ${className ?? ''}`} aria-hidden="true">
      {children}
    </div>
  )
}

const fadeUp = (delay = 0): Variants => ({
  rest: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, delay, ease: EASE } },
  hover: { opacity: 1, y: 0 },
})

/** The old way gets struck through when the card scrolls in. */
export function StruckLine({ children }: { children: ReactNode }) {
  return (
    <p className="relative inline-block text-sm text-muted">
      <span className="sr-only">Before: </span>
      {children}
      <motion.span
        aria-hidden="true"
        className="absolute top-1/2 left-0 h-px w-full origin-left bg-chili/70"
        variants={{
          rest: { scaleX: 0 },
          shown: { scaleX: 1, transition: { duration: 0.7, delay: 0.35, ease: EASE } },
          hover: { scaleX: 1 },
        }}
      />
    </p>
  )
}

/** A big truck bed with one small amber load: you pay for that block, not the bed. */
export function CostVisual() {
  return (
    <Stage className="flex h-36 items-center justify-center px-6">
      <div className="w-full">
        <div className="relative h-12 rounded-[4px] border-2 border-ink/25 bg-white">
          <motion.div
            className="absolute inset-y-1 left-1 rounded-[2px] bg-marigold"
            variants={{
              rest: { width: '0%' },
              shown: { width: '14%', transition: { duration: 0.9, delay: 0.2, ease: EASE } },
              hover: { width: '22%', transition: { duration: 0.5, ease: EASE } },
            }}
          />
          <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_calc(10%-1px),color-mix(in_srgb,var(--color-ink)_8%,transparent)_calc(10%-1px)_10%)]" />
        </div>
        <div className="mt-1 flex justify-between px-3">
          <span className="size-4 rounded-full bg-ink" />
          <span className="size-4 rounded-full bg-ink" />
        </div>
        <motion.p
          variants={fadeUp(0.6)}
          className="figures mt-1 text-center text-xs font-semibold text-muted"
        >
          You pay for <span className="text-ink">800 kg</span>, not 18,000
        </motion.p>
      </div>
    </Stage>
  )
}

/** Price lines draw in; on hover the saving is called out. */
export function PriceVisual() {
  const rows = [
    { k: '800 kg × Rs 6.5', v: 'Rs 5,200', strong: true },
    { k: 'Whole truck (est.)', v: '~Rs 86,800', strike: true },
  ]
  return (
    <Stage className="flex h-36 flex-col justify-center gap-2 px-6">
      {rows.map((r, i) => (
        <motion.div
          key={r.k}
          variants={fadeUp(0.15 + i * 0.15)}
          className="flex items-center justify-between rounded-[10px] border border-ink/10 bg-white px-3 py-2"
        >
          <span className="text-xs text-muted">{r.k}</span>
          <span
            className={`figures text-sm ${r.strike ? 'text-muted line-through decoration-chili' : 'text-ink'}`}
          >
            {r.v}
          </span>
        </motion.div>
      ))}
      <motion.div
        variants={{
          rest: { opacity: 0, scale: 0.9 },
          shown: { opacity: 1, scale: 1, transition: { duration: 0.5, delay: 0.5, ease: EASE } },
          hover: { opacity: 1, scale: 1.06, transition: { duration: 0.3 } },
        }}
        className="self-end rounded-full bg-success-50 px-3 py-1 text-xs font-bold text-success"
      >
        Save ~Rs 81,600
      </motion.div>
    </Stage>
  )
}

/** A route with a truck dot moving between check-ins. */
export function TrackVisual() {
  const cities = ['Lahore', 'Multan', 'Sukkur', 'Karachi']
  return (
    <Stage className="flex h-36 items-center px-6">
      <div className="relative w-full">
        <div className="absolute top-[7px] right-2 left-2 h-0.5 bg-ink/15" />
        <motion.div
          className="absolute top-[7px] left-2 h-0.5 bg-cobalt"
          variants={{
            rest: { width: '0%' },
            shown: { width: '33%', transition: { duration: 1, delay: 0.2, ease: EASE } },
            hover: { width: '66%', transition: { duration: 0.8, ease: EASE } },
          }}
        />
        <div className="relative flex justify-between">
          {cities.map((c, i) => (
            <motion.div
              key={c}
              variants={fadeUp(0.1 * i)}
              className="flex flex-col items-center gap-2"
            >
              <span
                className={`relative size-4 rounded-full border-2 ${i <= 1 ? 'border-cobalt bg-cobalt' : 'border-ink/30 bg-white'}`}
              >
                {i === 1 && <span className="mk-pulse absolute inset-0 rounded-full bg-cobalt" />}
              </span>
              <span className="text-[11px] font-semibold text-ink">{c}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </Stage>
  )
}

/** Pickup must come before drop-off on the truck's own route. */
export function RouteOrderVisual() {
  const stops = ['Lahore', 'Multan', 'Sukkur', 'Karachi']
  return (
    <Stage className="flex h-32 items-center px-5">
      <div className="flex w-full items-center justify-between gap-1">
        {stops.map((s, i) => (
          <motion.div key={s} variants={fadeUp(0.08 * i)} className="flex items-center gap-1">
            <span
              className={`rounded-[10px] border px-2 py-1 text-[11px] font-semibold ${
                i === 1 || i === 3
                  ? 'border-cobalt bg-cobalt text-white'
                  : 'border-ink/10 bg-white text-muted'
              }`}
            >
              {s}
            </span>
            {i < stops.length - 1 && (
              <motion.span
                className={`h-0.5 w-3 sm:w-5 ${i >= 1 ? 'bg-cobalt' : 'bg-ink/15'}`}
                variants={{
                  rest: { scaleX: 0 },
                  shown: { scaleX: 1, transition: { delay: 0.3 + i * 0.1 } },
                  hover: { scaleX: 1 },
                }}
              />
            )}
          </motion.div>
        ))}
      </div>
    </Stage>
  )
}

/** Capacity fills to the top and locks: the last request is refused. */
export function CapacityVisual() {
  return (
    <Stage className="flex h-32 flex-col justify-center gap-3 px-6">
      <div className="relative h-7 overflow-hidden rounded-[4px] border border-ink/15 bg-white">
        <motion.div
          className="absolute inset-y-0 left-0 bg-marigold"
          variants={{
            rest: { width: '0%' },
            shown: { width: '86%', transition: { duration: 1, delay: 0.2, ease: EASE } },
            hover: { width: '100%', transition: { duration: 0.6, ease: EASE } },
          }}
        />
      </div>
      <motion.div
        variants={fadeUp(0.7)}
        className="flex items-center justify-between text-[11px] font-semibold"
      >
        <span className="figures text-muted">Booked 10,300 / 12,000 kg</span>
        <span className="flex items-center gap-1 rounded-full bg-chili-50 px-2 py-0.5 text-chili">
          <Lock className="size-3" /> 2,000 kg refused
        </span>
      </motion.div>
    </Stage>
  )
}

/** The suggested rate band, with the carrier's rate sliding into it. */
export function RateVisual() {
  return (
    <Stage className="flex h-32 flex-col justify-center gap-3 px-6">
      <div className="relative h-2 rounded-full bg-ink/10">
        <div className="absolute inset-y-0 left-[30%] w-[40%] rounded-full bg-lacquer-50 ring-1 ring-lacquer/30" />
        <motion.span
          className="absolute -top-1.5 size-5 rounded-full border-4 border-white bg-night shadow"
          variants={{
            rest: { left: '5%' },
            shown: { left: '48%', transition: { duration: 1, delay: 0.2, ease: EASE } },
            hover: { left: '58%', transition: { duration: 0.6, ease: EASE } },
          }}
        />
      </div>
      <motion.div
        variants={fadeUp(0.6)}
        className="figures flex justify-between text-[11px] text-muted"
      >
        <span>Rs 5.2/kg</span>
        <span className="font-bold text-lacquer">Suggested Rs 6.5/kg</span>
        <span>Rs 7.8/kg</span>
      </motion.div>
    </Stage>
  )
}

/** Six code boxes fill in, then the job closes. */
export function CodeVisual() {
  const digits = '482916'.split('')
  return (
    <Stage className="flex h-32 items-center justify-center gap-1.5 px-4">
      {digits.map((d, i) => (
        <motion.span
          key={i}
          className="figures flex h-10 w-8 items-center justify-center rounded-[6px] border border-ink/15 bg-white text-lg text-ink"
          variants={{
            rest: { opacity: 0, y: 6 },
            shown: { opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.08 } },
            hover: { opacity: 1, y: 0, borderColor: 'var(--color-night)' },
          }}
        >
          {d}
        </motion.span>
      ))}
      <motion.span
        variants={fadeUp(0.8)}
        className="ml-1 flex size-8 items-center justify-center rounded-full bg-success text-white"
      >
        <Check className="size-4" strokeWidth={3} />
      </motion.span>
    </Stage>
  )
}

/** A delivery photo slides into frame. */
export function PhotoVisual() {
  return (
    <Stage className="flex h-32 items-center justify-center">
      <motion.div
        className="flex h-20 w-28 items-center justify-center rounded-[10px] bg-gradient-to-br from-marigold-deep to-star text-white shadow-lg"
        variants={{
          rest: { opacity: 0, rotate: -8, y: 10 },
          shown: {
            opacity: 1,
            rotate: -3,
            y: 0,
            transition: { duration: 0.7, delay: 0.2, ease: EASE },
          },
          hover: { opacity: 1, rotate: 0, y: -4, transition: { duration: 0.4 } },
        }}
      >
        <Camera className="size-7" />
      </motion.div>
      <motion.span
        variants={fadeUp(0.6)}
        className="figures absolute right-5 bottom-4 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-muted shadow"
      >
        ≤ 1 MB
      </motion.span>
    </Stage>
  )
}

/** City names in English and Urdu. */
export function UrduVisual() {
  const names = [
    ['Lahore', 'لاہور'],
    ['Multan', 'ملتان'],
    ['Karachi', 'کراچی'],
  ]
  return (
    <Stage className="flex h-32 items-center justify-center gap-3 px-4">
      {names.map(([en, ur], i) => (
        <motion.div
          key={en}
          variants={fadeUp(0.1 * i)}
          className="flex flex-col items-center rounded-[10px] border border-ink/10 bg-white px-3 py-2"
        >
          <span className="text-[12px] font-semibold text-ink">{en}</span>
          <span lang="ur" dir="rtl" className="font-urdu text-[13px] text-muted">
            {ur}
          </span>
        </motion.div>
      ))}
    </Stage>
  )
}

/** Monthly payouts as rising bars. */
export function DashboardVisual() {
  const bars = [30, 45, 38, 60, 52, 82]
  return (
    <Stage className="flex h-32 items-end justify-center gap-2 px-6 pb-4">
      {bars.map((h, i) => (
        <motion.span
          key={i}
          className={`w-6 rounded-t-[3px] ${i === bars.length - 1 ? 'bg-marigold' : 'bg-night/75'}`}
          variants={{
            rest: { height: 0 },
            shown: {
              height: `${h}%`,
              transition: { duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE },
            },
            hover: { height: `${Math.min(h + 10, 95)}%`, transition: { duration: 0.4 } },
          }}
        />
      ))}
    </Stage>
  )
}

/** A shareable link with a live pulse. */
export function LinkVisual() {
  return (
    <Stage className="flex h-32 items-center justify-center px-5">
      <motion.div
        variants={fadeUp(0.2)}
        className="flex items-center gap-2 rounded-full border border-ink/10 bg-white py-2 pr-4 pl-2 shadow-sm"
      >
        <span className="relative flex size-7 items-center justify-center rounded-full bg-cobalt text-white">
          <span className="mk-pulse absolute inset-0 rounded-full bg-cobalt" />
          <MapPin className="relative size-3.5" />
        </span>
        <span className="figures text-[12px] text-ink">/track/24d13fae…</span>
      </motion.div>
    </Stage>
  )
}
