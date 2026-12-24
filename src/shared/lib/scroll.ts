import type Lenis from 'lenis'

let lenisInstance: Lenis | null = null

export function setLenis(instance: Lenis | null) {
  lenisInstance = instance
}

export function getLenis() {
  return lenisInstance
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Jump straight to the top of the page. Uses Lenis when active so its internal position
 * never fights a native `window.scrollTo` (e.g. on route changes or menu transitions).
 */
export function scrollToTop() {
  if (typeof window === 'undefined') return
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { immediate: true, force: true })
  } else {
    window.scrollTo(0, 0)
  }
}

/**
 * Scroll to an in-page hash. Journey scenes are jumped to directly (instant, top-aligned)
 * so an anchor never replays the whole camera journey; other sections glide below the header.
 * `force` lets anchors fired while Lenis is stopped (mobile menu closing) still land.
 */
export function scrollToHash(hash: string, offset?: number): boolean {
  if (typeof document === 'undefined') return false
  const id = hash.replace(/^#/, '')
  const target = document.getElementById(id)
  if (!target) return false
  const isScene = target.classList.contains('journey-scene')
  const finalOffset = offset ?? (isScene ? 0 : -76)
  if (lenisInstance) {
    if (isScene) {
      lenisInstance.scrollTo(target, { offset: finalOffset, immediate: true, force: true })
    } else {
      lenisInstance.scrollTo(target, { offset: finalOffset, duration: 1.35, force: true })
    }
  } else {
    const top = target.getBoundingClientRect().top + window.scrollY + finalOffset
    window.scrollTo({ top, behavior: prefersReducedMotion() || isScene ? 'auto' : 'smooth' })
  }
  return true
}

/**
 * Mutable bridge between DOM scroll tracking and the R3F render loop.
 * Values are updated outside React so scrolling never re-renders the page tree.
 */
export const journeyState = {
  /** Active chapter index (0..8). */
  stage: 0,
  /** Continuous camera position: stage index + local scroll progress. */
  targetP: 0,
  /** Smoothed position used by the canvas. */
  currentP: 0,
  /** Local progress of the active chapter, 0..1. */
  localProgress: 0,
  /** Local progress for every chapter, 0..1 (used by the dining day-to-dusk blend). */
  stageProgress: [0, 0, 0, 0, 0, 0, 0, 0, 0] as number[],
  /** Target for the spaces plane: 0 = hall, 1 = rooftop garden. */
  spaceTarget: 0,
  spaceMix: 0,
  /** Target entrance selector: 0 = 80 Feet Road, 1 = Lake & Temple View. */
  entranceTarget: 0,
  entranceMix: 0,
  /** Whether the home journey is currently on screen. */
  canvasVisible: true,
  /** Normalised pointer position, -1..1. */
  pointerX: 0,
  pointerY: 0,
}

export function resetJourneyState(stage = 0) {
  journeyState.stage = stage
  journeyState.targetP = stage
  journeyState.currentP = stage
  journeyState.localProgress = 0
  journeyState.canvasVisible = true
}
