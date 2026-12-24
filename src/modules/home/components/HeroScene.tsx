import { useRef } from 'react'
import { Link } from 'react-router'
import { ArrowDown, CalendarDays } from 'lucide-react'
import { RotatingSeal } from '../../../shared/components/Brand'
import { SITE } from '../../../shared/content/site'
import { gsap, useGSAP } from '../../../shared/lib/gsap'
import type { JumpTo } from '../types'

interface HeroSceneProps {
  reducedMotion: boolean
  jumpTo: JumpTo
}

/** Opening chapter: display headline, primary actions and a quiet scroll cue. */
export function HeroScene({ reducedMotion, jumpTo }: HeroSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const lines = root.querySelectorAll<HTMLElement>('.hero__line-inner')
        const rest = root.querySelectorAll<HTMLElement>('[data-hero-fade]')

        const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 })
        tl.fromTo(
          lines,
          { yPercent: 112, autoAlpha: 0 },
          { yPercent: 0, autoAlpha: 1, duration: 1.15, stagger: 0.11 },
        )
          .fromTo(
            rest,
            { y: 18, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.09 },
            '-=0.65',
          )
          .fromTo(
            root.querySelectorAll<HTMLElement>('.hero__seal'),
            { autoAlpha: 0, scale: 0.92 },
            { autoAlpha: 1, scale: 1, duration: 1.4, ease: 'power2.out' },
            '-=0.9',
          )

        return () => {
          tl.kill()
        }
      })

      return () => mm.revert()
    },
    { scope: rootRef, dependencies: [reducedMotion], revertOnUpdate: true },
  )

  return (
    <div ref={rootRef} className="hero">
      <div className="container hero__inner">
        <p className="eyebrow eyebrow--light hero__eyebrow" data-hero-fade>
          <span className="hero__eyebrow-rule" aria-hidden="true" />
          {SITE.location} · Convention Hall &amp; Rooftop Garden
        </p>

        <h1 className="hero__title">
          <span className="hero__line">
            <span className="hero__line-inner">Where nature</span>
          </span>
          <span className="hero__line">
            <span className="hero__line-inner hero__line-inner--italic">celebrates</span>
          </span>
          <span className="hero__line">
            <span className="hero__line-inner">with you.</span>
          </span>
        </h1>

        <div className="hero__lower">
          <div className="hero__copy">
            <p className="hero__intro" data-hero-fade>
              {SITE.heroSubline} A place imagined for weddings, receptions and milestones that
              deserve to feel close to nature.
            </p>
            <div className="hero__actions" data-hero-fade>
              <Link to="/booking" state={{ source: 'home-hero' }} className="btn btn--champagne">
                <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
                Plan your celebration
              </Link>
              <a href="#spaces" className="btn btn--outline-light" onClick={jumpTo('spaces')}>
                Explore the spaces
                <ArrowDown size={16} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="hero__seal">
            <RotatingSeal tone="light" />
          </div>
        </div>

        <div className="hero__meta" data-hero-fade>
          <a href="#entrances" className="hero__scroll" onClick={jumpTo('entrances')}>
            <span className="hero__scroll-line" aria-hidden="true" />
            Scroll to begin the journey
          </a>
          <p className="hero__note">Concept visuals · Not final photography</p>
        </div>
      </div>
    </div>
  )
}
