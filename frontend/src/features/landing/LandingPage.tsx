import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, KeyRound, MapPin, PackageSearch, Truck } from 'lucide-react'
import { Brand } from '@/components/domain/Brand'
import { LoadBar } from '@/components/domain/LoadBar'
import { buttonClasses } from '@/components/ui/Button'
import type { City } from '@/types/api'

const YEAR = new Date().getFullYear()

/*
 * Kind: software (two-sided freight marketplace). Hero shows the product's own UI (a search result).
 * Worked example figures follow the pricing formula in docs/API_CONTRACT.md §3 and are estimates:
 * Multan → Karachi ≈ 887 km (great-circle × 1.2); 800 kg × Rs 6.5/kg = Rs 5,200;
 * smallest full truck for 800 kg = Shehzore at Rs 70/km ≈ Rs 62,090.
 */

const c = (id: number, name: string, nameUr: string): City => ({
  id,
  name,
  nameUr,
  province: '',
  latitude: 0,
  longitude: 0,
})
const LAHORE = c(10, 'Lahore', 'لاہور')
const MULTAN = c(7, 'Multan', 'ملتان')
const SUKKUR = c(4, 'Sukkur', 'سکھر')
const KARACHI = c(1, 'Karachi', 'کراچی')

/** Runs once when the element first scrolls into view (the page's one scroll moment). */
function useInViewOnce<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.45 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return { ref, seen }
}

function HeroProduct() {
  const [booked, setBooked] = useState(4200)
  useEffect(() => {
    const t = window.setTimeout(() => setBooked(5000), 900)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="hero-enter-late rounded-[var(--radius-sheet)] bg-sheet p-5 text-ink shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] ring-1 ring-black/5 sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-dust pb-4">
        <p className="font-semibold">Multan → Karachi · 800 kg</p>
        <span className="rounded-full bg-lacquer-50 px-2.5 py-0.5 text-sm font-semibold text-lacquer">
          3 trucks
        </span>
      </div>
      <div className="flex flex-col gap-3 py-4">
        <p className="flex flex-wrap items-center gap-x-1.5 font-semibold">
          <span className="text-muted">Lahore</span>
          <span className="h-0.5 w-4 rounded-full bg-dust" aria-hidden="true" />
          <span>Multan</span>
          <span className="h-0.5 w-4 rounded-full bg-cobalt" aria-hidden="true" />
          <span>Sukkur</span>
          <span className="h-0.5 w-4 rounded-full bg-cobalt" aria-hidden="true" />
          <span>Karachi</span>
        </p>
        <p className="figures text-sm text-muted">
          Thu 10 Dec · 22-wheeler trailer · Imran Goods Transport
        </p>
        <LoadBar capacityKg={12000} bookedKg={booked} pendingKg={700} size="md" />
      </div>
      <div className="flex items-end justify-between gap-4 border-t border-dust pt-4">
        <div>
          <p className="figures text-3xl">Rs 5,200</p>
          <p className="figures text-sm text-muted">800 kg × Rs 6.5/kg</p>
        </div>
        <div className="text-right">
          <p className="figures text-sm text-muted line-through decoration-chili/60">
            Full truck ~Rs 62,090
          </p>
          <p className="figures rounded-full bg-lacquer-50 px-2.5 py-0.5 text-sm text-lacquer">
            Save ~Rs 56,890
          </p>
        </div>
      </div>
    </div>
  )
}

function MatchDiagram() {
  const stops = [LAHORE, MULTAN, SUKKUR, KARACHI]
  return (
    <div className="rounded-[var(--radius-sheet)] border border-dust bg-sheet p-6 md:p-8">
      <ol
        className="relative grid grid-cols-4"
        aria-label="A return trip from Lahore to Karachi via Multan and Sukkur"
      >
        <span
          className="absolute top-[11px] right-[12.5%] left-[12.5%] h-1 rounded-full bg-dust"
          aria-hidden="true"
        />
        <span
          className="absolute top-[11px] right-[12.5%] left-[37.5%] h-1 rounded-full bg-cobalt"
          aria-hidden="true"
        />
        {stops.map((s, i) => (
          <li key={s.id} className="relative flex flex-col items-center gap-2 text-center">
            <span
              className={`z-10 size-6 rounded-full border-4 ${i === 0 ? 'border-dust bg-sheet' : 'border-cobalt bg-cobalt'}`}
              aria-hidden="true"
            />
            <span className={`font-semibold ${i === 0 ? 'text-muted' : ''}`}>{s.name}</span>
            <span lang="ur" dir="rtl" className="font-urdu text-sm text-muted">
              {s.nameUr}
            </span>
          </li>
        ))}
      </ol>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        <li className="rounded-[var(--radius-panel)] bg-lacquer-50 p-4">
          <p className="font-semibold text-lacquer">Multan → Karachi matches</p>
          <p className="mt-1 text-sm">
            Both cities are on the route, in the order the truck drives them.
          </p>
        </li>
        <li className="rounded-[var(--radius-panel)] bg-limewash p-4">
          <p className="font-semibold">Karachi → Multan doesn't</p>
          <p className="mt-1 text-sm text-muted">
            Same cities, wrong direction. That truck is heading south.
          </p>
        </li>
      </ul>
    </div>
  )
}

function FillMoment() {
  const { ref, seen } = useInViewOnce<HTMLDivElement>()
  const loads = [
    { who: 'Textile cartons, Multan → Karachi', kg: 800 },
    { who: 'Packaged food, Lahore → Sukkur', kg: 2400 },
    { who: 'Machinery parts, Lahore → Karachi', kg: 1500 },
  ]
  const booked = seen ? loads.reduce((a, l) => a + l.kg, 0) + 3300 : 3300
  return (
    <div ref={ref} className="flex flex-col gap-6">
      <div className="rounded-[var(--radius-sheet)] bg-sheet p-6 text-ink md:p-8">
        <p className="mb-4 font-semibold">Return leg, Lahore → Karachi · 12,000 kg capacity</p>
        <LoadBar capacityKg={12000} bookedKg={booked} size="lg" />
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {loads.map((l, i) => (
          <li
            key={l.who}
            className={`rounded-[var(--radius-panel)] border border-white/15 p-4 transition-all duration-500 ${seen ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}
            style={{ transitionDelay: `${300 + i * 250}ms` }}
          >
            <p className="figures text-2xl text-marigold">+{l.kg.toLocaleString('en-PK')} kg</p>
            <p className="mt-1 text-white/75">{l.who}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TrackingPreview() {
  return (
    <div className="rounded-[var(--radius-sheet)] border border-dust bg-sheet p-6">
      <p className="figures text-sm text-muted">Shipment WL-7K2Q9M</p>
      <p className="mt-1 text-xl font-bold">In transit · last seen in Sukkur</p>
      <ol className="mt-5 flex flex-col gap-4">
        {[
          { city: 'Multan', meta: 'Picked up 09:10', done: true },
          { city: 'Sukkur', meta: 'Check-in 14:05', done: true, current: true },
          { city: 'Karachi', meta: 'Delivery code + photo', done: false },
        ].map((s) => (
          <li key={s.city} className="flex items-center gap-3">
            <span
              className={`relative size-4 rounded-full border-2 border-cobalt ${s.done ? 'bg-cobalt' : 'bg-sheet'}`}
              aria-hidden="true"
            >
              {s.current && (
                <span className="absolute inset-0 animate-ping rounded-full bg-cobalt/40" />
              )}
            </span>
            <span className="flex-1 font-semibold">{s.city}</span>
            <span className="figures text-sm text-muted">{s.meta}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex gap-2" aria-label="Delivery code">
        {'418027'.split('').map((d, i) => (
          <span
            key={i}
            className="figures grid size-11 place-items-center rounded-[var(--radius-control)] border border-dust text-xl"
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

const linkUnderline =
  'bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_2px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 hover:bg-[length:100%_2px]'

export function LandingPage() {
  return (
    <div className="bg-limewash">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:bg-sheet focus:p-2"
      >
        Skip to content
      </a>

      {/* Hero — dark lacquer band */}
      <div className="relative overflow-hidden bg-[#0d2a22] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'repeating-linear-gradient(90deg, #fff 0 1px, transparent 1px 96px)',
          }}
        />
        <header className="relative mx-auto flex max-w-[1200px] items-center justify-between px-5 py-5 md:px-8">
          <Brand tone="light" />
          <nav aria-label="Main" className="flex items-center gap-2 sm:gap-5">
            <a
              href="#how"
              className={`hidden text-white/80 hover:text-white sm:inline ${linkUnderline}`}
            >
              How it works
            </a>
            <a
              href="#carriers"
              className={`hidden text-white/80 hover:text-white sm:inline ${linkUnderline}`}
            >
              For truck owners
            </a>
            <Link to="/login" className="min-h-11 content-center px-2 font-semibold text-white">
              Log in
            </Link>
          </nav>
        </header>

        <section
          className="relative mx-auto grid min-h-[calc(100dvh-84px)] max-w-[1200px] items-center gap-10 px-5 pt-6 pb-16 md:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14"
          aria-labelledby="hero-h"
        >
          <div className="hero-enter flex flex-col gap-6">
            <h1
              id="hero-h"
              className="font-display text-[2.6rem] text-white sm:text-5xl lg:text-[4.1rem]"
            >
              Ship part-loads on trucks already driving home.
            </h1>
            <p className="max-w-xl text-lg text-white/75">
              WapsiLoad lists the free space on return trips between Karachi, Lahore, Multan,
              Faisalabad and Islamabad. Small businesses book it by the kilo. Truck owners earn on
              the way back.
            </p>
            <p className="figures max-w-xl border-l-2 border-marigold pl-4 text-white">
              800 kg from Multan to Karachi: about Rs 5,200 shared, against roughly Rs 62,000 for a
              whole truck (estimate).
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className={buttonClasses(
                  'cargo',
                  'lg',
                  'transition-transform hover:-translate-y-0.5 active:translate-y-0',
                )}
              >
                Find truck space
              </Link>
              <Link
                to="/register"
                className={`${buttonClasses('ghost', 'lg', 'border border-white/30 text-white hover:bg-white/10 transition-transform hover:-translate-y-0.5 active:translate-y-0')}`}
              >
                Post a return trip
              </Link>
            </div>
          </div>
          <HeroProduct />
        </section>
      </div>

      <main id="main">
        {/* How matching works */}
        <section
          id="how"
          className="mx-auto flex min-h-[90dvh] max-w-[1200px] flex-col justify-center gap-10 px-5 py-20 md:px-8"
          aria-labelledby="how-h"
        >
          <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
            <h2 id="how-h" className="font-display text-3xl md:text-5xl">
              Matching follows the road.
            </h2>
            <p className="max-w-xl text-lg text-muted">
              A carrier lists every city the truck passes. You see a truck when both your cities are
              on its route in the right order, so a Lahore to Karachi return trip also carries
              Multan to Karachi goods.
            </p>
          </div>
          <MatchDiagram />
        </section>

        {/* The one scroll moment: a return leg filling up */}
        <section className="bg-[#0d2a22] text-white" aria-labelledby="fill-h">
          <div className="mx-auto flex min-h-[90dvh] max-w-[1200px] flex-col justify-center gap-10 px-5 py-20 md:px-8">
            <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
              <h2 id="fill-h" className="font-display text-3xl text-white md:text-5xl">
                An empty return leg, filled by three shippers.
              </h2>
              <p className="max-w-xl text-lg text-white/75">
                Space is reserved the moment the carrier accepts, in the same step that updates the
                load. A truck can never be booked past its capacity.
              </p>
            </div>
            <FillMoment />
          </div>
        </section>

        {/* Two sides */}
        <section
          id="carriers"
          className="mx-auto flex min-h-[90dvh] max-w-[1200px] flex-col justify-center gap-10 px-5 py-20 md:px-8"
          aria-labelledby="sides-h"
        >
          <h2 id="sides-h" className="font-display max-w-3xl text-3xl md:text-5xl">
            Built for both ends of the truck.
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            <article className="flex flex-col gap-4 rounded-[var(--radius-sheet)] border border-dust bg-sheet p-6 md:p-8">
              <Truck className="size-8 text-lacquer" aria-hidden="true" />
              <h3 className="text-2xl font-bold">Truck owners</h3>
              <ul className="flex flex-col gap-2 text-muted">
                <li>Post the return trip with its stops, date and free kg.</li>
                <li>Get a suggested rate per kg for the corridor.</li>
                <li>Accept the loads you want; no broker takes a cut.</li>
                <li>See earnings and how full your trucks ran.</li>
              </ul>
              <Link
                to="/register"
                className={buttonClasses(
                  'primary',
                  'md',
                  'mt-auto self-start transition-transform hover:-translate-y-0.5',
                )}
              >
                Post a return trip
              </Link>
            </article>
            <article className="flex flex-col gap-4 rounded-[var(--radius-sheet)] border border-dust bg-sheet p-6 md:p-8">
              <PackageSearch className="size-8 text-cobalt" aria-hidden="true" />
              <h3 className="text-2xl font-bold">Small businesses</h3>
              <ul className="flex flex-col gap-2 text-muted">
                <li>Search two cities, a date and your weight.</li>
                <li>See the price for your kilos next to a full-truck estimate.</li>
                <li>Request space and get the driver's number once accepted.</li>
                <li>Track every shipment and keep the proof of delivery.</li>
              </ul>
              <Link
                to="/register"
                className={buttonClasses(
                  'secondary',
                  'md',
                  'mt-auto self-start transition-transform hover:-translate-y-0.5',
                )}
              >
                Find truck space
              </Link>
            </article>
          </div>
        </section>

        {/* Trust */}
        <section className="border-t border-dust bg-sheet" aria-labelledby="trust-h">
          <div className="mx-auto grid min-h-[90dvh] max-w-[1200px] items-center gap-10 px-5 py-20 md:px-8 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <h2 id="trust-h" className="font-display text-3xl md:text-5xl">
                Proof at every stage.
              </h2>
              <ul className="flex flex-col gap-5">
                <li className="flex gap-3">
                  <MapPin className="mt-1 size-5 shrink-0 text-cobalt" aria-hidden="true" />
                  <p>
                    <span className="font-semibold">Check-ins along the route.</span>{' '}
                    <span className="text-muted">
                      The receiver follows a tracking link with no account needed.
                    </span>
                  </p>
                </li>
                <li className="flex gap-3">
                  <KeyRound className="mt-1 size-5 shrink-0 text-cobalt" aria-hidden="true" />
                  <p>
                    <span className="font-semibold">A delivery code only the receiver holds.</span>{' '}
                    <span className="text-muted">
                      The driver can't mark goods delivered without it.
                    </span>
                  </p>
                </li>
                <li className="flex gap-3">
                  <Camera className="mt-1 size-5 shrink-0 text-cobalt" aria-hidden="true" />
                  <p>
                    <span className="font-semibold">A photo at the door.</span>{' '}
                    <span className="text-muted">Both sides keep it, which settles disputes.</span>
                  </p>
                </li>
              </ul>
            </div>
            <TrackingPreview />
          </div>
        </section>

        {/* Close */}
        <section className="bg-[#0d2a22] text-white" aria-labelledby="close-h">
          <div className="mx-auto flex min-h-[70dvh] max-w-[1200px] flex-col items-start justify-center gap-8 px-5 py-20 md:px-8">
            <h2 id="close-h" className="font-display max-w-4xl text-4xl text-white md:text-6xl">
              Lahore — Multan — Karachi. Book the space.
            </h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className={buttonClasses(
                  'cargo',
                  'lg',
                  'transition-transform hover:-translate-y-0.5 active:translate-y-0',
                )}
              >
                Create a free account
              </Link>
              <Link
                to="/login"
                className={buttonClasses(
                  'ghost',
                  'lg',
                  'border border-white/30 text-white hover:bg-white/10',
                )}
              >
                Log in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#0a211b] text-white/70">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-8">
          <Brand tone="light" />
          <p className="text-sm">
            Prices on this page are estimates from WapsiLoad's pricing formula, not quotes.
          </p>
          <p className="text-sm">© {YEAR} WapsiLoad</p>
        </div>
      </footer>
    </div>
  )
}
