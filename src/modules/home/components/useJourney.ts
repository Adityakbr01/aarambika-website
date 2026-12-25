import { useSectionReveals } from './useSectionReveals'
import { useCallback, useRef, type RefObject } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '../../../lib/gsap'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { HALL, ROOF } from '../../../constant/site'
import { clamp, smoothstep } from '../../../lib/utils'
import { getLenis } from '../../../hooks/useSmoothScroll'
import type { createCamera } from './camera'

export function jumpTo(element: HTMLElement, offset = 0) {
  const y = window.scrollY + element.getBoundingClientRect().top + offset
  const lenis = getLenis()
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  else window.scrollTo(0, y)
  ScrollTrigger.update()
}

export function headerHeight() {
  return document.querySelector('header')?.offsetHeight || 0
}

export function useJourney(root: RefObject<HTMLDivElement | null>, onRoom: (roof: boolean) => void) {
  const { reducedMotion, isMobile } = useMotionPrefs()
  useSectionReveals(root, reducedMotion)
  const camera = useRef<ReturnType<typeof createCamera> | null>(null)
  const update = useRef<() => void>(() => {})
  const paint = useCallback((host: HTMLElement, src: string, z: number, x: number, y: number) => {
    if (camera.current) camera.current.show(host,src,z,x,y)
    else host.style.transform = 'scale(' + (1 + z * 0.55) + ') translate(' + x * 8 + '%, ' + y * 8 + '%)'
  }, [])
  const refresh = useCallback(() => update.current(), [])

  useGSAP(() => {
    const page = root.current!
    const find = (selector: string) => page.querySelector<HTMLElement>(selector)
    const hero = find('[data-hero]')
    const rooms = find('[data-rooms]')
    const room = find('[data-room-visual]')
    const dining = find('[data-dining-scene]')
    const footer = find('[data-footer-panel]')
    const header = find('header')!
    let cameraObserver: IntersectionObserver | undefined
    let disposed = false
    let raf = 0
    const wide = !reducedMotion && !isMobile
    const sync = () => {
      const hh = header.offsetHeight
      const vh = innerHeight
      const top = hero?.getBoundingClientRect().top || 0
      header.toggleAttribute('data-solid', !hero || top < -32)
      if (reducedMotion || document.querySelector('dialog[open]')) return
      if (rooms && room) {
        const box = rooms.getBoundingClientRect()
        if (box.top < vh && box.bottom > 0) {
          const distance = rooms.offsetHeight - rooms.firstElementChild!.getBoundingClientRect().height
          const p = distance > 1 ? clamp((hh - box.top) / distance) : 0
          if (distance > 1) onRoom(p >= 0.5)
          const roof = distance > 1 ? p >= 0.5 : room.dataset.roof === 'true'
          const travel = distance > 1 ? Math.sin(p * Math.PI) : clamp((vh - box.top) / vh)
          if (camera.current) camera.current.show(room, roof ? ROOF : HALL, travel)
          else room.style.transform = 'scale(' + (1 + travel * 0.08) + ')'
        }
      }
      if (dining) {
        const rect = dining.getBoundingClientRect()
        if (rect.bottom > 0 && rect.top < vh) {
          const p = smoothstep(0, 1, (vh * 0.5 - rect.top) / (vh * 0.43))
          dining.style.setProperty('--day', (1 - p) * 100 + '%')
        }
      }
    }
    update.current = sync
    sync()
    const resize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        ScrollTrigger.refresh()
        sync()
      })
    }
    const observer = new ResizeObserver(resize)
    for (const el of page.querySelectorAll('main > section, [data-occasion-panel], footer')) observer.observe(el)
    window.addEventListener('resize',resize)
    window.addEventListener('scroll',sync,{passive:true})
    document.fonts.ready.then(() => { if (!disposed) resize() })
    if (!reducedMotion) {
      if (hero) {
        gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: true } })
          .to('[data-hero-content]', { yPercent: 30, opacity: 0, duration: 0.6 }, 0)
          .to('[data-tour-link] svg:first-child', { x: isMobile ? '14vw' : '-21vw', y: '-36vh', rotation: 32, duration: 0.95 }, 0)
          .to('[data-hero-shade]', { opacity: 0.25, duration: 0.65 }, 0)
          .fromTo('[data-hero-stage]', { clipPath: 'inset(0% 0% 0% round 0% 0% 0% 0%)' }, { immediateRender: false, clipPath: 'inset(0% 5% 4% round 45% 45% 0% 0%)', duration: 0.45 }, 0.55)
      }
      if (rooms && wide && 'WebGL2RenderingContext' in window) {
        cameraObserver = new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting || disposed) return
          cameraObserver?.disconnect()
          import('./camera').then(({createCamera}) => {
            if (disposed) return
            camera.current = createCamera()
            room?.style.removeProperty('transform')
            sync()
          }).catch(() => { /* Keep the initial still and ordinary controls. */ })
        }, { rootMargin: '1200px 0px' })
        cameraObserver.observe(rooms)
      }
      const garden = find('#details')
      if (garden) {
        const figures = garden.querySelectorAll<HTMLElement>(':scope > figure')
        const copy = garden.querySelector<HTMLElement>(':scope > div')
        const pics = garden.querySelectorAll<HTMLElement>('[data-frame] > [data-picture]')
        const tl = gsap.timeline({
          scrollTrigger: { trigger: garden, start: 'top bottom', end: 'bottom top', scrub: true },
        })
        if (!isMobile && figures.length === 2 && pics.length === 2) {
          tl.fromTo(figures[0], { y: 44 }, { y: -44, ease: 'none' }, 0)
            .fromTo(pics[0], { yPercent: -10, scale: 1.22 }, { yPercent: 10, scale: 1.22, ease: 'none' }, 0)
            .fromTo(figures[1], { y: -48 }, { y: 48, ease: 'none' }, 0)
            .fromTo(pics[1], { yPercent: 10, scale: 1.22 }, { yPercent: -10, scale: 1.22, ease: 'none' }, 0)
          if (copy) tl.fromTo(copy, { y: -26 }, { y: 26, ease: 'none' }, 0)
        } else {
          pics.forEach(pic => {
            tl.fromTo(pic, { yPercent: -9, scale: 1.2 }, { yPercent: 9, scale: 1.2, ease: 'none' }, 0)
          })
        }
      }
      // Move the image inside each mask. Both dining layers must stay aligned
      // while the independent day/dusk wipe changes its clipping boundary.
      for (const photo of page.querySelectorAll(
        '[data-drift], #invitation [data-frame] > [data-picture], #dining [data-frame] > [data-picture]',
      )) {
        gsap.fromTo(photo, {yPercent:-4,scale:1.1}, {
          yPercent:4,scale:1.1,ease:'none',scrollTrigger:{
            trigger:photo.parentElement,start:'top bottom',end:'bottom top',scrub:true,
          },
        })
      }
      if (footer) gsap.fromTo(footer,{scale:0.91}, {
        scale:1,ease:'none',scrollTrigger:{
          trigger:footer.parentElement,start:'clamp(top bottom)',end:'clamp(bottom bottom)',scrub:true,
        },
      })
    }
    return () => {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize',resize)
      window.removeEventListener('scroll',sync)
      cameraObserver?.disconnect()
      camera.current?.dispose()
      camera.current = null
      room?.style.removeProperty('transform')
      dining?.style.removeProperty('--day')
    }
  }, {scope:root,dependencies:[reducedMotion,isMobile],revertOnUpdate:true})
  return { refresh, paint, reducedMotion }
}
