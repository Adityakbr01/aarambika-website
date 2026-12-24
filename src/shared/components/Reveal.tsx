import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '../lib/gsap'
import { cn } from '../lib/utils'

interface RevealProps {
  children: ReactNode
  className?: string
  /** Stagger offset in milliseconds. */
  delay?: number
  /** `mask` rises a little further with a softer curve; `rise` is the quieter default. */
  variant?: 'rise' | 'mask'
}

/**
 * Scroll-triggered reveal built on GSAP ScrollTrigger + useGSAP.
 * Content is visible by default (no CSS hiding), so reduced-motion and no-JS states stay readable.
 */
export function Reveal({ children, className, delay = 0, variant = 'rise' }: RevealProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      const inner = root.querySelector<HTMLElement>('.reveal__inner')
      if (!inner) return

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          inner,
          { autoAlpha: 0, y: variant === 'mask' ? 34 : 22 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.95,
            delay: delay / 1000,
            ease: 'power3.out',
            scrollTrigger: { trigger: root, start: 'top 88%', once: true },
          },
        )
      })
      return () => mm.revert()
    },
    { scope: rootRef },
  )

  return (
    <div ref={rootRef} className={cn('reveal', className)} data-reveal={variant}>
      <div className="reveal__inner">{children}</div>
    </div>
  )
}
