import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLocation } from 'react-router'
import { CHAPTERS } from '../../../shared/content/journey'
import { GALLERY } from '../../../shared/content/site'
import { gsap, ScrollTrigger, useGSAP } from '../../../shared/lib/gsap'
import { journeyState, scrollToHash, scrollToTop } from '../../../shared/lib/scroll'
import { clamp } from '../../../shared/lib/utils'

export const SCENE_IDS = CHAPTERS.map((chapter) => chapter.id)
export const CELEBRATIONS_INDEX = SCENE_IDS.indexOf('celebrations')
export const DINING_INDEX = SCENE_IDS.indexOf('dining')

const PRELOAD_IMAGES = Array.from(new Set(GALLERY.map((item) => item.src)))
const DESKTOP_QUERY = '(min-width: 1024px)'
const DINING_DUSK_AT = 0.42

/** Maps a chapter's local progress (0..1) to a gentle eased rail position. */
function scrollCelebrationRail(rail: HTMLDivElement | null, local: number) {
  if (!rail || typeof window === 'undefined' || !window.matchMedia(DESKTOP_QUERY).matches) return
  const max = rail.scrollWidth - rail.clientWidth
  if (max <= 0) return
  const eased = clamp((local - 0.06) / 0.86)
  rail.scrollLeft = max * (eased * eased * (3 - 2 * eased))
}

export interface JourneyScrollApi {
  activeStage: number
  stageActive: boolean
  diningDusk: boolean
  sceneRefs: RefObject<Array<HTMLElement | null>>
  afterRef: RefObject<HTMLDivElement | null>
  railRef: RefObject<HTMLDivElement | null>
}

/**
 * Scroll is the only clock for the home journey.
 *
 * Built with GSAP ScrollTrigger + useGSAP:
 * - one progress trigger per chapter (start: top top → end: bottom bottom) writes the camera bridge
 *   (`journeyState`) outside React, so scrolling never re-renders the scene tree;
 * - one line trigger per chapter (top 50% → bottom 50%) decides which panel is active;
 * - one trigger on the after-journey block pauses canvas rendering when it scrolls into view.
 *
 * Reversing scroll reverses everything, and reduced-motion skips the triggers entirely.
 */
export function useJourneyScroll(reducedMotion: boolean): JourneyScrollApi {
  const location = useLocation()
  const [activeStage, setActiveStage] = useState(0)
  const [stageActive, setStageActive] = useState(true)
  const [diningDusk, setDiningDusk] = useState(false)

  const sceneRefs = useRef<Array<HTMLElement | null>>([])
  const afterRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const duskRef = useRef(false)

  useGSAP(
    () => {
      if (reducedMotion) {
        journeyState.stage = 0
        journeyState.targetP = 0
        journeyState.currentP = 0
        journeyState.localProgress = 0
        setStageActive(false)
        return
      }

      const scenes = sceneRefs.current.filter((node): node is HTMLElement => Boolean(node))
      if (!scenes.length) return
      const after = afterRef.current
      const rail = railRef.current

      const triggers: ScrollTrigger[] = []

      const commitActive = (index: number) => {
        setActiveStage(index)
      }

      const commitDusk = (dusk: boolean) => {
        if (dusk === duskRef.current) return
        duskRef.current = dusk
        setDiningDusk(dusk)
      }

      scenes.forEach((scene, index) => {
        const isLast = index === scenes.length - 1

        // Camera progress across the pinned part of the chapter.
        triggers.push(
          ScrollTrigger.create({
            trigger: scene,
            start: 'top top',
            end: 'bottom bottom',
            onUpdate: (self) => {
              const local = clamp(self.progress)
              journeyState.stageProgress[index] = local
              if (self.isActive) {
                journeyState.stage = index
                journeyState.localProgress = local
                journeyState.targetP = isLast && local >= 1 ? index : index + local
              }
              if (index === DINING_INDEX) commitDusk(local > DINING_DUSK_AT)
              if (index === CELEBRATIONS_INDEX) scrollCelebrationRail(rail, local)
            },
            onLeave: () => {
              journeyState.stageProgress[index] = 1
              journeyState.targetP = isLast ? index : index + 1
            },
            onLeaveBack: () => {
              journeyState.stageProgress[index] = 0
              journeyState.targetP = index
            },
          }),
        )

        // Which full-height panel sits under the centre line of the viewport.
        triggers.push(
          ScrollTrigger.create({
            trigger: scene,
            start: 'top 50%',
            end: 'bottom 50%',
            onToggle: (self) => {
              if (self.isActive) commitActive(index)
            },
          }),
        )
      })

      // Pause the WebGL canvas as soon as the page below the journey enters the viewport.
      if (after) {
        triggers.push(
          ScrollTrigger.create({
            trigger: after,
            start: 'top bottom',
            end: 'bottom top',
            onToggle: (self) => setStageActive(!self.isActive),
          }),
        )
      }

      // Establish the correct state on mount (deep links, restored scroll, mid-page reloads).
      const syncFromLayout = () => {
        const vh = window.innerHeight
        const center = vh * 0.5
        let active = -1
        for (let i = 0; i < scenes.length; i += 1) {
          const rect = scenes[i].getBoundingClientRect()
          const total = scenes[i].offsetHeight - vh
          journeyState.stageProgress[i] = total > 4 ? clamp(-rect.top / total) : rect.top <= center ? 1 : 0
          if (rect.top <= center && rect.bottom > center) active = i
        }
        if (active < 0) {
          const firstTop = scenes[0].getBoundingClientRect().top
          active = firstTop > center ? 0 : scenes.length - 1
        }
        const isLast = active === scenes.length - 1
        const local = journeyState.stageProgress[active] ?? 0
        journeyState.stage = active
        journeyState.localProgress = local
        journeyState.targetP = isLast && local >= 1 ? active : active + local
        journeyState.currentP = journeyState.targetP
        journeyState.spaceMix = journeyState.spaceTarget
        journeyState.entranceMix = journeyState.entranceTarget
        commitActive(active)
        commitDusk(active === DINING_INDEX && local > DINING_DUSK_AT)
        scrollCelebrationRail(rail, journeyState.stageProgress[CELEBRATIONS_INDEX] ?? 0)
      }

      syncFromLayout()

      // Fonts and the Lenis boot can shift layout slightly; re-measure once things settle.
      const refresh = () => ScrollTrigger.refresh()
      gsap.delayedCall(0.35, refresh)
      const onLoad = () => refresh()
      window.addEventListener('load', onLoad)

      return () => {
        window.removeEventListener('load', onLoad)
        triggers.forEach((trigger) => trigger.kill())
        gsap.killTweensOf(window)
      }
    },
    { dependencies: [reducedMotion], revertOnUpdate: true },
  )

  // Hash arrivals (including links from other pages) land directly on the requested scene/section.
  useEffect(() => {
    const hash = location.hash
    if (!hash) {
      if (location.key === 'default') scrollToTop()
      return
    }
    const id = hash.slice(1)
    const isScene = SCENE_IDS.includes(id)
    let second = 0
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        scrollToHash(hash)
      })
    })
    // A late pass catches layout that settles after fonts/images decode.
    const timer = window.setTimeout(() => scrollToHash(hash), isScene ? 240 : 60)
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
      window.clearTimeout(timer)
    }
  }, [location.key, location.hash])

  // Warm the gallery images once the hero has settled.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      PRELOAD_IMAGES.forEach((src) => {
        const image = new Image()
        image.src = src
      })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [])

  // Lenis ↔ ScrollTrigger wiring lives only in useSmoothScroll so updates never double-fire.

  return { activeStage, stageActive, diningDusk, sceneRefs, afterRef, railRef }
}
