import { useEffect } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { prefersReducedMotion, setLenis } from '../lib/scroll'

/**
 * App-level Lenis smooth scrolling wired into GSAP's ticker and ScrollTrigger.
 *
 * Conflict-free integration notes:
 * - `autoRaf: false` — GSAP's ticker is the only rAF loop, so Lenis never advances twice per frame.
 * - Lenis scrolls the window natively (no transform scroller), so ScrollTrigger needs no
 *   scrollerProxy; it only needs `ScrollTrigger.update` on every Lenis scroll and `lenis.resize()`
 *   whenever ScrollTrigger re-measures.
 * - `anchors: false` — hash links go through `scrollToHash` / the router, never Lenis' own handler.
 * - `respectReducedMotion: false` — `gsap.matchMedia` owns the reduced-motion switch and destroys
 *   Lenis entirely, handing scrolling back to the browser.
 * - `syncTouch: false` — touch devices keep native momentum and address-bar behaviour.
 * - Built with useGSAP so the ticker callback, listeners and instance revert on unmount.
 */
export function useSmoothScroll() {
  useGSAP(() => {
    ScrollTrigger.config({ ignoreMobileResize: true })

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        autoRaf: false,
        anchors: false,
        respectReducedMotion: false,
        smoothWheel: true,
        syncTouch: false,
        autoResize: true,
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        wheelMultiplier: 0.95,
        touchMultiplier: 1.4,
      })
      setLenis(lenis)

      // ScrollTrigger re-measures → keep Lenis' dimensions in step.
      const onRefresh = () => lenis.resize()
      ScrollTrigger.addEventListener('refresh', onRefresh)

      // Lenis advances → ScrollTrigger recalculates. Single update per frame via gsap.ticker.
      const onScroll = () => ScrollTrigger.update()
      lenis.on('scroll', onScroll)

      const raf = (time: number) => {
        lenis.raf(time * 1000)
      }
      gsap.ticker.add(raf)
      gsap.ticker.lagSmoothing(0)

      return () => {
        gsap.ticker.remove(raf)
        gsap.ticker.lagSmoothing(500, 33)
        ScrollTrigger.removeEventListener('refresh', onRefresh)
        lenis.off('scroll', onScroll)
        lenis.destroy()
        setLenis(null)
      }
    })

    return () => mm.revert()
  }, [])

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])
}

export { prefersReducedMotion }
