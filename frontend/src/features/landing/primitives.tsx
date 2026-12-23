import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { motion } from 'motion/react'

export const EASE = [0.16, 1, 0.3, 1] as const

/** Fade-and-rise once when scrolled into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

type Segment = { kind: 'word' | 'space'; value: string; accent: boolean }

function collect(node: ReactNode, accent: boolean, out: Segment[]) {
  if (node == null || typeof node === 'boolean') return
  if (typeof node === 'string' || typeof node === 'number') {
    for (const part of String(node).split(/(\s+)/)) {
      if (!part) continue
      out.push({ kind: /^\s+$/.test(part) ? 'space' : 'word', value: part, accent })
    }
    return
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collect(child, accent, out))
    return
  }
  if (typeof node === 'object' && 'props' in node) {
    const el = node as { props: { children?: ReactNode; 'data-accent'?: boolean } }
    collect(el.props.children, accent || Boolean(el.props['data-accent']), out)
  }
}

/** Marks the part of a heading drawn in the accent colour inside <TextRevealScroll>. */
export function Accent({ children }: { children: ReactNode }) {
  return <span data-accent>{children}</span>
}

/**
 * Scroll-scrubbed heading: words light up as the heading travels up the viewport
 * (ported from the Governex landing). Screen readers get the plain sentence.
 */
export function TextRevealScroll({
  children,
  accentClassName = 'text-[#183630]',
  dimOpacity = 0.16,
  startOffset = 90,
  endOffset = 35,
}: {
  children: ReactNode
  accentClassName?: string
  dimOpacity?: number
  startOffset?: number
  endOffset?: number
}) {
  const rootRef = useRef<HTMLSpanElement>(null)
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([])
  const segments = useMemo(() => {
    const out: Segment[] = []
    collect(children, false, out)
    return out
  }, [children])
  const plain = segments.map((s) => s.value).join('')

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const words = wordRefs.current.filter((el): el is HTMLSpanElement => el !== null)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      words.forEach((el) => (el.style.opacity = '1'))
      return
    }
    let visible = false
    let frame = 0
    const compute = () => {
      if (!visible) return
      const rect = root.getBoundingClientRect()
      const vh = window.innerHeight
      const start = vh * (startOffset / 100)
      const end = vh * (endOffset / 100)
      const progress = Math.min(
        Math.max((start - rect.top) / Math.max(rect.height + start - end, 1), 0),
        1,
      )
      const lit = progress * words.length
      words.forEach((el, i) => {
        const t = Math.min(Math.max(lit - i, 0), 1)
        el.style.opacity = String(dimOpacity + t * (1 - dimOpacity))
      })
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(compute)
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false
        if (visible) schedule()
      },
      { rootMargin: '200px 0px 200px 0px' },
    )
    observer.observe(root)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [segments, dimOpacity, startOffset, endOffset])

  let w = 0
  return (
    <span ref={rootRef} className="block">
      <span className="sr-only">{plain}</span>
      <span aria-hidden="true">
        {segments.map((s, i) => {
          if (s.kind === 'space') return <span key={i}>{s.value}</span>
          const index = w++
          return (
            <span
              key={i}
              ref={(el) => {
                wordRefs.current[index] = el
              }}
              className={s.accent ? accentClassName : undefined}
              style={{ opacity: dimOpacity, transition: 'opacity 0.15s linear' }}
            >
              {s.value}
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** Word-by-word rise for the hero headline (runs once on mount). */
export function RevealWords({
  lines,
  lineClassNames = [],
  delay = 0,
}: {
  lines: string[]
  lineClassNames?: string[]
  delay?: number
}) {
  // Running word index across lines, for the stagger delay.
  const offsets = lines.map((_, li) =>
    lines.slice(0, li).reduce((n, l) => n + l.split(' ').length, 0),
  )
  return (
    <motion.span className="block" initial="hidden" animate="shown">
      <span className="sr-only">{lines.join(' ')}</span>
      {lines.map((line, li) => (
        <span key={li} className={`block ${lineClassNames[li] ?? ''}`} aria-hidden="true">
          {line.split(' ').map((word, wi) => {
            const i = offsets[li] + wi
            return (
              <span
                key={wi}
                className="-my-[0.08em] inline-block overflow-hidden py-[0.12em] align-bottom"
              >
                <motion.span
                  className="inline-block"
                  variants={{
                    hidden: { y: '110%', opacity: 0 },
                    shown: {
                      y: '0%',
                      opacity: 1,
                      transition: { duration: 0.9, delay: delay + i * 0.06, ease: EASE },
                    },
                  }}
                >
                  {word}
                  {' '}
                </motion.span>
              </span>
            )
          })}
        </span>
      ))}
    </motion.span>
  )
}

export function Eyebrow({
  index,
  label,
  tone = 'light',
}: {
  index: string
  label: string
  tone?: 'light' | 'dark'
}) {
  const dark = tone === 'dark'
  return (
    <div
      className={`mk-eyebrow flex items-center gap-3 ${dark ? 'text-[#E5C690]' : 'text-[#183630]'}`}
    >
      <span>{index}</span>
      <span className={`h-px w-10 ${dark ? 'bg-[#E5C690]/40' : 'bg-[#183630]/35'}`} />
      <span className={dark ? 'text-[#E3DAC9]/70' : 'text-[#5A6660]'}>{label}</span>
    </div>
  )
}

/** Number that counts toward its value when it changes. */
export function useCountUp(value: number, duration = 600) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(value)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const start = performance.now()
    const a = from.current
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      el.textContent = Math.round(a + (value - a) * eased).toLocaleString('en-PK')
      if (t < 1) frame = requestAnimationFrame(tick)
      else from.current = value
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return ref
}
