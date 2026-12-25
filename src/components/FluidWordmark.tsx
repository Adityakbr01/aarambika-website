import clsx from 'clsx'
import styles from './FluidWordmark.module.css'
import { useEffect, useRef } from 'react'
import type { FluidWordmarkHandle } from '../lib/fluidWordmark'
import { useMotionPrefs } from '../hooks/useMotionPrefs'

interface FluidWordmarkProps {
  text: string
  className?: string
}

/**
 * Footer wordmark that stays a plain DOM heading for reduced-motion users and
 * upgrades to a WebGL fluid/distortion canvas once the display font is ready.
 */
export function FluidWordmark({ text, className = '' }: FluidWordmarkProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { reducedMotion } = useMotionPrefs()

  useEffect(() => {
    if (reducedMotion) return
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    let disposed = false
    let handle: FluidWordmarkHandle | null = null

    const start = async () => {
      try {
        await Promise.all([
          document.fonts.load('400 100px "Gotham"', text.toUpperCase()),
          document.fonts.ready,
        ])
      } catch {
        // Fall through with the CSS fallback stack; the canvas still renders.
      }
      if (disposed) return
      const module = await import('../lib/fluidWordmark').catch(() => null)
      if (disposed || !module) return
      handle = module.createFluidWordmark(host, canvas, { text })
      if (handle) host.dataset.fluid = 'on'
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return
      observer.disconnect()
      void start()
    }, { rootMargin: '100% 0px' })
    observer.observe(host)

    return () => {
      disposed = true
      observer.disconnect()
      delete host.dataset.fluid
      handle?.destroy()
      handle = null
    }
  }, [reducedMotion, text])

  return (
    <div ref={hostRef} className={clsx(styles.wordmark, className)} aria-hidden="true">
      <span className={styles.wordmarkText}>{text}</span>
      <canvas ref={canvasRef} className={styles.wordmarkCanvas} aria-hidden="true" />
    </div>
  )
}
