import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Menu, X } from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { EASE } from './primitives'

const links = [
  { href: '#product', label: 'Product' },
  { href: '#calculator', label: 'Savings' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#faq', label: 'FAQ' },
]

type Tone = 'hero' | 'night' | 'paper'

/** Which band sits under the floating nav right now. */
function toneUnderNav(): Tone {
  if (window.scrollY < 40) return 'hero'
  for (const node of document.elementsFromPoint(window.innerWidth / 2, 72)) {
    const tone = (node as HTMLElement).closest?.('[data-nav-tone]')?.getAttribute('data-nav-tone')
    if (tone === 'night' || tone === 'paper') return tone
  }
  return 'paper'
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const [tone, setTone] = useState<Tone>('hero')
  const [hidden, setHidden] = useState(false)
  const last = useRef(0)
  const paper = tone === 'paper'
  const floating = tone !== 'hero'

  useEffect(() => {
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = window.scrollY
        setTone(toneUnderNav())
        if (open || y < 64) {
          setHidden(false)
          last.current = y
          return
        }
        const delta = y - last.current
        if (Math.abs(delta) < 6) return
        setHidden(delta > 0)
        last.current = y
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  const show = !hidden || open

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: show ? 0 : -110, opacity: show ? 1 : 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={`pointer-events-none fixed inset-x-0 z-50 transition-[top,padding] duration-500 ${
        floating ? 'top-3 px-3 sm:top-4 sm:px-5' : 'top-0 px-0'
      }`}
    >
      <div
        className={`pointer-events-auto mx-auto flex items-center justify-between gap-2 transition-[background-color,border-color,border-radius,box-shadow,padding,max-width] duration-500 ${
          floating
            ? paper
              ? 'max-w-5xl rounded-full border border-[#10261F]/[0.07] bg-[#ECE4D5]/95 px-2 py-1.5 pl-3 shadow-[0_8px_28px_-18px_rgba(16,38,31,0.4)] sm:px-3'
              : 'max-w-5xl rounded-full border border-white/10 bg-[#183630]/92 px-2 py-1.5 pl-3 shadow-[0_12px_36px_-20px_rgba(0,0,0,0.5)] sm:px-3'
            : 'max-w-7xl rounded-none border-0 bg-transparent px-5 py-5 sm:px-8 sm:py-6'
        }`}
      >
        <Link to="/" aria-label="WapsiLoad home" className="flex items-center gap-2 rounded-full">
          <BrandMark className="size-7" />
          <span
            className={`text-lg font-extrabold tracking-tight transition-colors ${paper ? 'text-[#10261F]' : 'text-white'}`}
            style={{ fontVariationSettings: "'wdth' 112" }}
          >
            WapsiLoad
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Sections">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-300 ${
                paper
                  ? 'text-[#5A6660] hover:bg-[#10261F]/[0.05] hover:text-[#10261F]'
                  : 'text-[#E3DAC9]/70 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Link
            to="/login"
            className={`hidden rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-300 sm:inline-flex ${
              paper ? 'text-[#183630] hover:text-[#10261F]' : 'text-[#E3DAC9]/80 hover:text-white'
            }`}
          >
            Log in
          </Link>
          <Link
            to="/register"
            className={`group inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold transition-colors duration-300 sm:text-[13px] ${
              paper
                ? 'bg-[#183630] text-white hover:bg-[#10261F]'
                : 'bg-[#E5C690] text-[#183630] hover:bg-[#ECD6AA]'
            }`}
          >
            <span className="whitespace-nowrap">Get started</span>
            <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={`flex size-9 items-center justify-center rounded-full transition-colors lg:hidden ${
              paper
                ? 'text-[#10261F] hover:bg-[#10261F]/[0.06]'
                : 'text-[#E3DAC9] hover:bg-white/[0.08]'
            }`}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-auto mx-auto mt-2 max-w-5xl rounded-3xl p-3 lg:hidden ${floating ? '' : 'mx-5 sm:mx-8'} ${
              paper
                ? 'border border-[#10261F]/[0.08] bg-[#ECE4D5] text-[#10261F]'
                : 'border border-white/10 bg-[#183630] text-[#EFE8DA]'
            }`}
          >
            <nav className="flex flex-col text-[15px] font-semibold" aria-label="Sections (mobile)">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-2xl px-4 py-3 transition-colors ${paper ? 'hover:bg-[#10261F]/[0.05]' : 'hover:bg-white/[0.06]'}`}
                >
                  {l.label}
                </a>
              ))}
              <div className={`my-2 h-px ${paper ? 'bg-[#10261F]/10' : 'bg-white/10'}`} />
              <Link
                to="/login"
                className={`rounded-2xl px-4 py-3 ${paper ? 'text-[#183630]' : 'text-[#E5C690]'}`}
              >
                Log in
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
