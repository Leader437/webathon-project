import { useEffect, useRef } from 'react'
import { MotionConfig } from 'motion/react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import './landing.css'
import { Navbar } from './Navbar'
import { HeroSection, IntroSection, MarqueeSection } from './top'
import { BothEndsSection, FeaturesBento, ProductTourSection } from './middle'
import {
  CtaSection,
  FaqSection,
  Footer,
  HowItWorksSection,
  MatchFlowSection,
  PricingSection,
} from './bottom'

/** Lenis smooth scrolling for the landing page only, with a top progress bar and smooth anchor jumps. */
function useSmoothScroll(bar: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const setBar = (p: number) => {
      if (!bar.current) return
      bar.current.style.transform = `scaleX(${Math.max(p, 0.001)})`
      bar.current.style.opacity = p > 0.008 ? '1' : '0'
    }
    const nativeProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setBar(max > 0 ? window.scrollY / max : 0)
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nativeProgress()
      window.addEventListener('scroll', nativeProgress, { passive: true })
      return () => window.removeEventListener('scroll', nativeProgress)
    }

    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, autoRaf: true, anchors: false })
    const onScroll = () => setBar(lenis.progress)
    lenis.on('scroll', onScroll)
    onScroll()

    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]')
      const id = anchor?.getAttribute('href')?.slice(1)
      const target = id ? document.getElementById(id) : null
      if (!target) return
      e.preventDefault()
      lenis.scrollTo(target, {
        offset: -96,
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
      })
      history.replaceState(null, '', `#${id}`)
    }
    document.addEventListener('click', onClick)

    return () => {
      document.removeEventListener('click', onClick)
      lenis.off('scroll', onScroll)
      lenis.destroy()
    }
  }, [bar])
}

export function LandingPage() {
  const bar = useRef<HTMLDivElement>(null)
  useSmoothScroll(bar)

  return (
    <MotionConfig reducedMotion="user">
      <div className="mk relative min-h-svh w-full overflow-x-clip bg-[#183630] antialiased selection:bg-[#E5C690] selection:text-[#183630]">
        <div
          ref={bar}
          className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-gradient-to-r from-[#183630] via-[#A8C3B5] to-[#E5C690]"
          style={{ transform: 'scaleX(0.001)', opacity: 0 }}
          aria-hidden="true"
        />
        <div className="mk-grain pointer-events-none fixed inset-0 z-[40]" aria-hidden="true" />
        <a
          href="#main"
          className="sr-only z-[80] rounded-full bg-[#E5C690] px-4 py-2 font-semibold text-[#183630] focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main">
          <HeroSection />
          <MarqueeSection />
          <IntroSection />
          <ProductTourSection />
          <BothEndsSection />
          <FeaturesBento />
          <MatchFlowSection />
          <HowItWorksSection />
          <PricingSection />
          <FaqSection />
          <CtaSection />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  )
}
