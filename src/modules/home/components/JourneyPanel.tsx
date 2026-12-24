import type { ReactNode } from 'react'
import { cn } from '../../../shared/lib/utils'
import { pad2 } from '../../../shared/lib/utils'

interface JourneyPanelProps {
  /** Whether this chapter is the one under the centre of the viewport. */
  active: boolean
  reducedMotion: boolean
  className?: string
  /** Override the `aria-hidden`/`inert` pairing (used for the after-journey block). */
  children: ReactNode
}

/**
 * Sticky, full-viewport scene panel. Inactive panels are hidden from pointer, keyboard and
 * assistive tech with `inert` + `aria-hidden` (not opacity alone). Reduced-motion keeps every
 * panel active and readable.
 */
export function JourneyPanel({ active, reducedMotion, className, children }: JourneyPanelProps) {
  const isActive = reducedMotion || active
  return (
    <div
      className={cn('journey-panel', isActive && 'is-active', className)}
      inert={reducedMotion || isActive ? undefined : true}
      aria-hidden={reducedMotion ? undefined : !isActive}
    >
      {children}
    </div>
  )
}

interface ChapterMarkProps {
  index: number
  label: string
  align?: 'start' | 'center'
}

/** Numbered chapter marker shared by every journey scene. */
export function ChapterMark({ index, label, align = 'start' }: ChapterMarkProps) {
  return (
    <div className={cn('chapter-mark', align === 'center' && 'chapter-mark--center')}>
      <span className="chapter-mark__num">{pad2(index + 1)}</span>
      <span className="chapter-mark__rule" aria-hidden="true" />
      <span className="chapter-mark__label">{label}</span>
    </div>
  )
}
