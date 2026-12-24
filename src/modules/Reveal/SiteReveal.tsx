import { useEffect, useRef, useState } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '../../shared/lib/gsap'
import { prefersReducedMotion } from '../../shared/lib/scroll'

/** Greetings cycled through the opening, ending on the local Kannada greeting. */
const GREETINGS = [
  'Namaste',
  'Bonjour',
  'Hola',
  'こんにちは',
  'Ciao',
  'Olá',
  'Merhaba',
  'Salaam',
  'Aloha',
  'Namaskara',
] as const

const STEP = 0.22
const LAST_HOLD = 0.42

function shouldSkip(): boolean {
  if (typeof window === 'undefined') return true
  if (prefersReducedMotion()) return true
  if (window.location.hash.length > 1) return true
  return false
}

/**
 * Opening reveal: a forest-deep curtain receives the page with a rapid, single-stage
 * carousel of greetings in many languages, then splits horizontally to let the page through.
 * Plays once per full page load; skipped for reduced motion and hash deep-links.
 */
export function SiteReveal() {
  const [done, setDone] = useState(shouldSkip)
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const auraRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const panelTopRef = useRef<HTMLDivElement>(null)
  const panelBottomRef = useRef<HTMLDivElement>(null)

  // Lock scrolling while the curtain is closed.
  useEffect(() => {
    if (done) return
    const root = document.documentElement
    root.classList.add('is-revealing')
    return () => root.classList.remove('is-revealing')
  }, [done])

  useGSAP(
    () => {
      if (done) return
      const root = rootRef.current
      if (!root) return

      // Only the page elements that exist get the focus pull; selector strings would be
      // scoped to the overlay.
      const chrome = [
        document.querySelector<HTMLElement>('.site-header'),
        document.querySelector<HTMLElement>('.app-main'),
      ].filter((el): el is HTMLElement => Boolean(el))

      const words = gsap.utils.toArray<HTMLElement>('.site-reveal__word', root)
      const exitAt = (words.length - 1) * STEP + LAST_HOLD

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          gsap.set(chrome, { clearProps: 'all' })
          ScrollTrigger.refresh()
          setDone(true)
        },
      })

      // Soft aura breathes behind the words.
      tl.fromTo(
        auraRef.current,
        { autoAlpha: 0, scale: 0.86 },
        { autoAlpha: 1, scale: 1, duration: 0.8 },
        0,
      ).to(auraRef.current, { scale: 1.08, duration: exitAt, ease: 'none' }, 0)

      // Hairline progress fills across the greeting sequence.
      tl.fromTo(
        progressRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: exitAt, ease: 'none' },
        0.08,
      )

      // Odometer-style greeting ticker: each word rises through the stage mask, then exits up.
      words.forEach((word, index) => {
        const at = index * STEP
        tl.fromTo(
          word,
          { yPercent: 112, autoAlpha: 0, filter: 'blur(8px)' },
          { yPercent: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.32 },
          at,
        )
        if (index < words.length - 1) {
          tl.to(
            word,
            { yPercent: -112, autoAlpha: 0, filter: 'blur(6px)', duration: 0.26, ease: 'power2.in' },
            at + STEP - 0.03,
          )
        }
      })

      // Stage and progress retire; page beneath pulls into focus.
      tl.to(stageRef.current, { autoAlpha: 0, y: -16, duration: 0.34, ease: 'power2.in' }, exitAt)
      tl.to(progressRef.current, { autoAlpha: 0, duration: 0.28 }, exitAt)
      tl.to(auraRef.current, { autoAlpha: 0, duration: 0.32 }, exitAt)

      if (chrome.length && window.matchMedia('(min-width: 768px)').matches) {
        tl.fromTo(
          chrome,
          { filter: 'blur(14px) brightness(0.92)', scale: 1.02 },
          { filter: 'blur(0px) brightness(1)', scale: 1, duration: 1.05, ease: 'power3.out' },
          exitAt + 0.2,
        )
      }

      // Two halves part from the centre line to reveal the page.
      tl.to(
        panelTopRef.current,
        { yPercent: -101, duration: 0.9, ease: 'power3.inOut' },
        exitAt + 0.16,
      )
      tl.to(
        panelBottomRef.current,
        { yPercent: 101, duration: 0.9, ease: 'power3.inOut' },
        exitAt + 0.19,
      )

      return () => {
        tl.kill()
      }
    },
    { scope: rootRef, dependencies: [done], revertOnUpdate: true },
  )

  if (done) return null

  return (
    <div ref={rootRef} className="site-reveal" aria-hidden="true">
      <div className="site-reveal__bg">
        <div ref={panelTopRef} className="site-reveal__panel site-reveal__panel--top">
          <span className="site-reveal__hairline" />
        </div>
        <div ref={panelBottomRef} className="site-reveal__panel site-reveal__panel--bottom">
          <span className="site-reveal__hairline" />
        </div>
      </div>

      <div ref={auraRef} className="site-reveal__aura" />

      <div ref={stageRef} className="site-reveal__stage">
        <div className="site-reveal__words">
          {GREETINGS.map((greeting, index) => (
            <span
              key={greeting}
              className="site-reveal__word"
              style={{ opacity: 0, visibility: 'hidden' }}
              data-last={index === GREETINGS.length - 1 ? 'true' : undefined}
            >
              {greeting}
            </span>
          ))}
        </div>
        <div className="site-reveal__progress" ref={progressRef} />
      </div>
    </div>
  )
}
