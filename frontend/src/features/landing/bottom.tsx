import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react'
import { ArrowRight, Check, Handshake, PackageCheck, Plus, Search, Truck } from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { NightRoad } from './top'
import { Accent, EASE, Eyebrow, Reveal, TextRevealScroll } from './primitives'

const loads = [
  { label: 'Textiles · 800 kg', meta: 'Lahore → Karachi' },
  { label: 'Rice · 1,200 kg', meta: 'Multan → Sukkur' },
  { label: 'Furniture · 400 kg', meta: 'Faisalabad → Multan' },
]
const trucks = [
  { label: '22-wheeler · 7,800 kg free', meta: 'Lahore → Multan → Sukkur → Karachi' },
  { label: 'Mazda · 2,200 kg free', meta: 'Faisalabad → Multan → Karachi' },
  { label: '10-wheeler · 1,900 kg free', meta: 'Islamabad → Lahore → Multan' },
]

function FlowNode({
  label,
  meta,
  side,
  delay,
}: {
  label: string
  meta: string
  side: 'left' | 'right'
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: side === 'left' ? -16 : 16 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.7, delay, ease: EASE }}
      className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
    >
      <p className="text-[14px] font-semibold text-night-ink">{label}</p>
      <p className="text-[12px] text-night-ink-2/55">{meta}</p>
    </motion.div>
  )
}

/** Loads on the left, trucks on the right, matched through WapsiLoad in the middle. */
export function MatchFlowSection() {
  return (
    <section className="mk-paper relative px-5 py-20 sm:px-8 md:py-28" data-nav-tone="paper">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-end gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <Eyebrow index="05" label="Matching" />
            <h2 className="mk-h2 mt-5 text-[clamp(1.85rem,3.4vw,2.6rem)]">
              <TextRevealScroll>Loads meet the trucks already going their way.</TextRevealScroll>
            </h2>
          </div>
          <Reveal delay={0.06} className="lg:col-span-5">
            <p className="text-[15px] leading-relaxed text-muted">
              A load matches a truck only when both of its cities are on the truck’s route, in
              order, and the truck has the free kilos. Everything else is filtered out.
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="mt-10 md:mt-12">
          <div className="mk-night relative overflow-hidden rounded-[28px] px-4 py-8 sm:px-8 lg:px-10">
            <div className="mk-grid-night absolute inset-0 opacity-60" aria-hidden="true" />
            <p className="sr-only">
              Example: textiles from Lahore to Karachi match the 22-wheeler running Lahore, Multan,
              Sukkur, Karachi.
            </p>
            <div
              className="relative grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]"
              aria-hidden="true"
            >
              <div className="flex flex-col gap-3">
                <p className="mk-eyebrow text-marigold">Loads</p>
                {loads.map((l, i) => (
                  <FlowNode key={l.label} {...l} side="left" delay={i * 0.1} />
                ))}
              </div>
              <div className="relative flex flex-col items-center py-4">
                <svg
                  viewBox="0 0 160 200"
                  className="absolute inset-0 hidden h-full w-full md:block"
                  preserveAspectRatio="none"
                >
                  {[30, 100, 170].map((y) => (
                    <g key={y}>
                      <path
                        d={`M 0 ${y} C 50 ${y}, 50 100, 80 100`}
                        fill="none"
                        stroke="color-mix(in srgb, var(--color-night-ink-2) 15%, transparent)"
                        strokeWidth="2"
                      />
                      <path
                        d={`M 0 ${y} C 50 ${y}, 50 100, 80 100`}
                        fill="none"
                        stroke="var(--color-marigold)"
                        strokeWidth="2.5"
                        className="mk-flow-dash"
                      />
                      <path
                        d={`M 80 100 C 110 100, 110 ${y}, 160 ${y}`}
                        fill="none"
                        stroke="color-mix(in srgb, var(--color-night-ink-2) 15%, transparent)"
                        strokeWidth="2"
                      />
                      <path
                        d={`M 80 100 C 110 100, 110 ${y}, 160 ${y}`}
                        fill="none"
                        stroke="var(--color-teal)"
                        strokeWidth="2.5"
                        className="mk-flow-dash"
                      />
                    </g>
                  ))}
                </svg>
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
                  className="relative flex w-40 flex-col items-center gap-2 rounded-3xl border border-marigold/40 bg-night-2 px-4 py-5 text-center shadow-[0_0_60px_-10px_color-mix(in_srgb,var(--color-marigold)_50%,transparent)]"
                >
                  <BrandMark className="size-9" />
                  <p className="text-[13px] font-bold text-white">WapsiLoad</p>
                  <p className="text-[11px] text-night-ink-2/60">Route order + free kg</p>
                </motion.div>
              </div>
              <div className="flex flex-col gap-3">
                <p className="mk-eyebrow text-teal md:text-right">Return trucks</p>
                {trucks.map((t, i) => (
                  <FlowNode key={t.label} {...t} side="right" delay={0.2 + i * 0.1} />
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

const steps = [
  {
    icon: Truck,
    title: 'Carrier posts the trip',
    desc: 'Cities in order, date, truck type and free space. A suggested per-kg rate is filled in.',
  },
  {
    icon: Search,
    title: 'Shipper finds space',
    desc: 'Search two cities and a weight, compare prices, and request the truck that fits.',
  },
  {
    icon: Handshake,
    title: 'Carrier accepts',
    desc: 'The kilos are reserved, phone numbers are shared and the tracking link goes live.',
  },
  {
    icon: PackageCheck,
    title: 'Delivered with the code',
    desc: 'The driver enters the receiver’s code and adds a photo. The job is closed.',
  },
]

export function HowItWorksSection() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 60%'] })
  const line = useTransform(scrollYProgress, [0, 1], [0, 1])
  return (
    <section
      id="how-it-works"
      className="mk-night relative scroll-mt-28 overflow-hidden px-5 py-24 sm:px-8 md:py-36"
      data-nav-tone="night"
    >
      <div
        className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-ember)_40%,transparent),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="06" label="How it works" tone="dark" />
            </Reveal>
            <h2 className="mk-h2 mt-6 text-night-ink">
              <TextRevealScroll accentClassName="text-marigold">
                From empty kilos to a closed job <Accent>in four steps.</Accent>
              </TextRevealScroll>
            </h2>
          </div>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <p className="mk-lede text-night-ink-2/65">
              No broker in the middle. The carrier and the shipper deal directly, and the app keeps
              the record.
            </p>
          </Reveal>
        </div>

        <div ref={ref} className="relative mt-16 md:mt-24">
          <div
            className="absolute top-6 right-0 left-0 hidden h-px bg-white/10 lg:block"
            aria-hidden="true"
          />
          <motion.div
            style={{ scaleX: line }}
            className="absolute top-6 right-0 left-0 hidden h-px origin-left bg-gradient-to-r from-night via-sky to-marigold lg:block"
            aria-hidden="true"
          />
          <ol className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {steps.map((s, i) => {
              const Icon = s.icon
              return (
                <motion.li
                  key={s.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.8, delay: i * 0.12, ease: EASE }}
                  className="relative"
                >
                  <div className="relative z-10 flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-night-3 text-marigold shadow-[0_0_0_6px_var(--color-night)]">
                    <Icon className="size-5" />
                  </div>
                  <p className="mk-eyebrow mt-7 text-marigold">Step 0{i + 1}</p>
                  <h3 className="mt-2 text-[20px] font-bold tracking-tight text-night-ink">
                    {s.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-night-ink-2/60">
                    {s.desc}
                  </p>
                </motion.li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}

const plans = [
  {
    name: 'Shippers',
    price: 'Rs 0',
    unit: 'to join',
    blurb: 'For small businesses sending part-loads.',
    limits: 'Pay the carrier per kg, nothing more',
    features: [
      'Search every return trip',
      'Price shown before you request',
      'Tracking link for your receiver',
      'Delivery code and photo proof',
    ],
    cta: 'Find truck space',
    featured: false,
  },
  {
    name: 'Carriers',
    price: '5%',
    unit: 'of delivered loads',
    blurb: 'For owners and fleets with space on the way back.',
    limits: 'Free to post · fee only when a load is delivered',
    features: [
      'Post return trips in a minute',
      'Suggested per-kg rate',
      'Accept only the loads you want',
      'Earnings and load dashboard',
    ],
    cta: 'Post a return trip',
    featured: true,
  },
  {
    name: 'Receivers',
    price: 'Rs 0',
    unit: 'always',
    blurb: 'For whoever is waiting at the other end.',
    limits: 'No account needed',
    features: [
      'Public tracking link',
      'City check-ins as they happen',
      'Hand over the code when goods arrive',
    ],
    cta: 'See how tracking works',
    featured: false,
  },
]

export function PricingSection() {
  return (
    <section
      id="pricing"
      className="mk-paper relative scroll-mt-28 px-5 py-24 sm:px-8 md:py-36"
      data-nav-tone="paper"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal className="flex justify-center">
            <Eyebrow index="07" label="Pricing" />
          </Reveal>
          <h2 className="mk-h2 mt-6">
            <TextRevealScroll>
              Free to join. <Accent>Pay for kilos, not trucks.</Accent>
            </TextRevealScroll>
          </h2>
          <Reveal delay={0.1}>
            <p className="mk-lede mt-5 text-muted">
              Shippers pay the carrier for their weight. WapsiLoad’s fee comes out of the carrier’s
              payout on delivered loads.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
          {plans.map((p, i) => (
            <motion.div
              key={p.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.8, delay: i * 0.1, ease: EASE }}
              className={
                p.featured
                  ? 'mk-night relative flex flex-col overflow-hidden rounded-[28px] p-8 shadow-[0_40px_80px_-40px_color-mix(in_srgb,var(--color-night)_80%,transparent)] lg:-my-4 lg:py-12'
                  : 'mk-card flex flex-col p-8'
              }
            >
              {p.featured && (
                <>
                  <div className="mk-grid-night absolute inset-0 opacity-70" aria-hidden="true" />
                  <div
                    className="absolute -top-24 -right-24 size-72 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-ember)_30%,transparent),transparent_70%)]"
                    aria-hidden="true"
                  />
                </>
              )}
              <div className="relative flex flex-1 flex-col">
                <div className="flex items-center justify-between">
                  <h3
                    className={`text-[22px] font-bold tracking-tight ${p.featured ? 'text-night-ink' : 'text-ink'}`}
                  >
                    {p.name}
                  </h3>
                  {p.featured && (
                    <span className="rounded-full bg-marigold px-3 py-1 text-[11px] font-bold text-lacquer">
                      Earn on the way back
                    </span>
                  )}
                </div>
                <p
                  className={`mt-2 text-[14px] ${p.featured ? 'text-night-ink-2/65' : 'text-muted'}`}
                >
                  {p.blurb}
                </p>
                <div className="mt-8 flex items-baseline gap-2">
                  <span
                    className={`figures text-6xl ${p.featured ? 'text-night-ink' : 'text-ink'}`}
                  >
                    {p.price}
                  </span>
                  <span
                    className={`text-[14px] ${p.featured ? 'text-night-ink-2/60' : 'text-muted'}`}
                  >
                    {p.unit}
                  </span>
                </div>
                <p
                  className={`mt-6 rounded-2xl px-4 py-3 text-[13px] font-semibold ${p.featured ? 'bg-white/[0.06] text-amber-soft' : 'bg-limewash text-lacquer'}`}
                >
                  {p.limits}
                </p>
                <ul className="mt-7 flex-1 space-y-3.5">
                  {p.features.map((f) => (
                    <li
                      key={f}
                      className={`flex items-start gap-3 text-[14px] ${p.featured ? 'text-night-ink' : 'text-ink'}`}
                    >
                      <span
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                          p.featured ? 'bg-marigold text-lacquer' : 'bg-success-50 text-success'
                        }`}
                      >
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
                {p.name === 'Receivers' ? (
                  <a href="#product" className="mk-btn mk-btn-outline mt-10 w-full">
                    {p.cta} <ArrowRight className="size-4" />
                  </a>
                ) : (
                  <Link
                    to="/register"
                    className={`mk-btn mt-10 w-full ${p.featured ? 'mk-btn-amber' : 'mk-btn-outline'}`}
                  >
                    {p.cta} <ArrowRight className="size-4" />
                  </Link>
                )}
              </div>
            </motion.div>
          ))}
        </div>
        <p className="mt-12 text-center text-[13px] text-muted">
          Whole-truck figures on this page are estimates from distance and truck type, not quotes.
        </p>
      </div>
    </section>
  )
}

const faqs = [
  {
    q: 'How is the price worked out?',
    a: 'Each carrier sets a per-kg rate for their trip, starting from a suggestion based on distance and truck type. You pay your weight times that rate. The whole-truck figure next to it is an estimate for comparison.',
  },
  {
    q: 'Which trucks show up in my search?',
    a: 'Only trucks whose route passes your pickup city before your drop-off city, on or near your date, with at least your weight still free.',
  },
  {
    q: 'Can a truck be overbooked?',
    a: 'No. Space is only reserved when the carrier accepts, and that step checks the free kilos and reserves them together. If the truck is full, the acceptance is refused.',
  },
  {
    q: 'How does the receiver know where the goods are?',
    a: 'Once the booking is accepted you get a tracking link to share, on WhatsApp or anywhere. It shows the route and every check-in the driver makes, without anyone’s phone number.',
  },
  {
    q: 'What stops a driver from marking a load delivered early?',
    a: 'Delivery needs the 6-digit code that only the shipper and receiver can see, plus a photo of the goods. Too many wrong codes lock the delivery.',
  },
  {
    q: 'How do payments work?',
    a: 'In this version the shipper pays the carrier directly. WapsiLoad records a 5% fee on each delivered load from the carrier’s payout.',
  },
  {
    q: 'Which trucks can carriers list?',
    a: 'Anything from a Shehzore (about 1.5 t) to a 22-wheeler trailer (about 35 t). The truck type sets the default free space, which the carrier can change.',
  },
]

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section
      id="faq"
      className="mk-paper relative scroll-mt-28 px-5 pb-24 sm:px-8 md:pb-36"
      data-nav-tone="paper"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 border-t border-ink/10 pt-24 md:pt-32 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-32">
            <Reveal>
              <Eyebrow index="08" label="Questions" />
            </Reveal>
            <h2 className="mk-h2 mt-6">
              <TextRevealScroll>
                What people ask <Accent>before their first load.</Accent>
              </TextRevealScroll>
            </h2>
          </div>
        </div>
        <div className="lg:col-span-7">
          <ul className="border-t border-ink/10">
            {faqs.map((f, i) => {
              const isOpen = open === i
              return (
                <motion.li
                  key={f.q}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.7, delay: i * 0.04, ease: EASE }}
                  className="border-b border-ink/10"
                >
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-6 py-6 text-left"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                  >
                    <span className="text-[17px] font-bold tracking-tight text-ink sm:text-[19px]">
                      {f.q}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                        isOpen ? 'bg-ink text-marigold' : 'bg-ink/[0.06] text-ink'
                      }`}
                    >
                      <Plus className="size-4" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-${i}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-2xl pb-7 text-[15px] leading-relaxed text-muted">
                          {f.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function CtaSection() {
  return (
    <section className="mk-night relative overflow-hidden" data-nav-tone="night">
      <NightRoad />
      <div
        className="absolute inset-0 bg-gradient-to-b from-night via-night/30 to-night"
        aria-hidden="true"
      />
      <div className="relative mx-auto flex min-h-[80svh] max-w-5xl flex-col items-center justify-center px-5 py-32 text-center sm:px-8">
        <Reveal>
          <BrandMark className="size-14 drop-shadow-[0_20px_40px_color-mix(in_srgb,var(--color-marigold)_45%,transparent)]" />
        </Reveal>
        <h2 className="mk-display mt-8 text-night-ink">
          Fill the empty <span className="text-marigold">kilometres.</span>
        </h2>
        <Reveal delay={0.15}>
          <p className="mk-lede mx-auto mt-6 max-w-xl text-night-ink-2/70">
            Carriers earn on the way back. Shippers send part-loads at part-load prices. Create an
            account in a minute.
          </p>
        </Reveal>
        <Reveal
          delay={0.25}
          className="mt-10 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row"
        >
          <Link to="/register" className="mk-btn mk-btn-amber">
            Find truck space <ArrowRight className="size-4" />
          </Link>
          <Link to="/register" className="mk-btn mk-btn-ghost-dark">
            Post a return trip
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

const YEAR = new Date().getFullYear()

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'Product tour', href: '#product' },
      { label: 'Savings calculator', href: '#calculator' },
      { label: 'Features', href: '#features' },
      { label: 'Pricing', href: '#pricing' },
    ],
  },
  {
    title: 'Get started',
    links: [
      { label: 'Create an account', to: '/register' },
      { label: 'Log in', to: '/login' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'Help and rules',
    links: [
      { label: 'Help', to: '/help' },
      { label: 'What you cannot send', to: '/prohibited-goods' },
      { label: 'Terms of use', to: '/terms' },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="mk-night relative border-t border-white/10" data-nav-tone="night">
      <div className="mx-auto max-w-7xl px-5 pt-20 pb-10 sm:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-12">
          <div className="col-span-2 md:col-span-5">
            <Link to="/" aria-label="WapsiLoad home" className="flex w-fit items-center gap-2.5">
              <BrandMark className="size-9" />
              <span
                className="text-2xl font-extrabold text-white"
                style={{ fontVariationSettings: "'wdth' 112" }}
              >
                WapsiLoad
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-night-ink-2/55">
              Part-load freight on return trips across Pakistan. Carriers fill empty space, shippers
              pay by the kilo.
            </p>
          </div>
          {columns.map((c) => (
            <div key={c.title} className="md:col-span-2 md:last:col-span-3">
              <p className="mk-eyebrow text-marigold">{c.title}</p>
              <ul className="mt-5 space-y-3 text-[14px]">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {'to' in l && l.to ? (
                      <Link
                        to={l.to}
                        className="text-night-ink-2/70 transition-colors hover:text-white"
                      >
                        {l.label}
                      </Link>
                    ) : 'href' in l && l.href ? (
                      <a
                        href={l.href}
                        className="text-night-ink-2/70 transition-colors hover:text-white"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <span className="text-night-ink-2/50">{l.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-20 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-[13px] text-night-ink-2/40 sm:flex-row sm:items-center">
          <p>© {YEAR} WapsiLoad</p>
          <p>Prices on this page are estimates, not quotes.</p>
        </div>
        <p
          className="pointer-events-none mt-12 select-none text-[clamp(3.5rem,14vw,11rem)] leading-none font-extrabold tracking-tight text-white/[0.06]"
          style={{ fontVariationSettings: "'wdth' 125" }}
          aria-hidden="true"
        >
          WapsiLoad
        </p>
      </div>
    </footer>
  )
}
