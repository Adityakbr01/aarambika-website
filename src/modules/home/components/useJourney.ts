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
    const hero = find('.hero')
    const rooms = find('.rooms')
    const room = find('.room-visual')
    const events = find('.occasions')
    const row = find('.occasion-row')
    const dining = find('.dining-scene')
    const footer = find('.footer-panel')
    const header = find('header')!
    let disposed = false
    let raf = 0
    const wide = !reducedMotion && !isMobile
    const measure = () => {
      if (events && row) {
        const distance = row.scrollWidth - row.clientWidth
        const fits = events.firstElementChild!.getBoundingClientRect().height <= innerHeight - headerHeight() + 1
        const travel = wide && fits && distance > 1 ? distance : 0
        if (travel && !events.hasAttribute('data-track')) row.scrollLeft = 0
        events.toggleAttribute('data-track', !!travel)
        events.style.setProperty('--travel', travel + 'px')
      }
    }
    const sync = () => {
      const hh = header.offsetHeight
      const vh = innerHeight
      const top = hero?.getBoundingClientRect().top || 0
      header.classList.toggle('solid', !hero || top < -32)
      page.classList.toggle('at-end', (find('.invitation .actions')?.getBoundingClientRect().top ?? Infinity) < vh - 56)
      if (reducedMotion || document.querySelector('dialog[open]')) return
      const enhanced = page.classList.contains('has-camera')
      if (rooms && room) {
        const box = rooms.getBoundingClientRect()
        if (box.top < vh && box.bottom > 0) {
          const distance = rooms.offsetHeight - rooms.firstElementChild!.getBoundingClientRect().height
          const p = distance > 1 ? clamp((hh - box.top) / distance) : 0
          if (distance > 1) onRoom(p >= 0.5)
          const roof = distance > 1 ? p >= 0.5 : room.dataset.roof === 'true'
          const travel = distance > 1 ? Math.sin(p * Math.PI) : clamp((vh - box.top) / vh)
          if (enhanced) camera.current?.show(room, roof ? ROOF : HALL, travel)
          else room.style.transform = 'scale(' + (1 + travel * 0.08) + ')'
        }
      }
      if (row && events?.hasAttribute('data-track')) {
        const d = row.scrollWidth - row.clientWidth
        row.scrollLeft = Math.min(d, Math.max(0, hh - events.getBoundingClientRect().top))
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
    measure()
    sync()
    const resize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        measure()
        ScrollTrigger.refresh()
        sync()
      })
    }
    const observer = new ResizeObserver(resize)
    for (const el of page.querySelectorAll('main > section, .occasion-panel, .questions, footer')) observer.observe(el)
    window.addEventListener('resize',resize)
    window.addEventListener('scroll',sync,{passive:true})
    document.fonts.ready.then(() => { if (!disposed) resize() })
    if (!reducedMotion) {
      if (hero) {
        gsap.from('.hero-scene', { scale: 1.1, duration: 1.8, ease: 'power3.out' })
        gsap.from('.hero-content > *, .tour-link', {
          y: 36, opacity: 0, stagger: 0.12, duration: 1.1, ease: 'power3.out',
        })
        gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: true } })
          .to('.hero-content', { yPercent: 30, opacity: 0, duration: 0.6 }, 0)
          .to('.tour-link svg:first-child', { x: isMobile ? '14vw' : '-21vw', y: '-36vh', rotation: 32, duration: 0.95 }, 0)
          .to('.hero-shade', { opacity: 0.25, duration: 0.65 }, 0)
          .fromTo('.hero-stage', { clipPath: 'inset(0% 0% 0% round 0% 0% 0% 0%)' }, { immediateRender: false, clipPath: 'inset(0% 5% 4% round 45% 45% 0% 0%)', duration: 0.45 }, 0.55)
        for (const title of page.querySelectorAll('main h2')) {
          gsap.from(title, { y: 32, opacity: 0, duration: 0.85, ease: 'power3.out',
            scrollTrigger: { trigger: title, start: 'top 97%', once: true } })
        }
      }
      if (hero && wide && 'WebGL2RenderingContext' in window) {
        import('./camera').then(({createCamera}) => {
          if (disposed) return
          camera.current = createCamera()
          page.classList.add('has-camera')
          room?.style.removeProperty('transform')
          sync()
        }).catch(() => { /* Keep the initial still and ordinary controls. */ })
      }
      for (const photo of page.querySelectorAll('.drift')) {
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
      camera.current?.dispose()
      camera.current = null
      page.classList.remove('has-camera')
      room?.style.removeProperty('transform')
      dining?.style.removeProperty('--day')
    }
  }, {scope:root,dependencies:[reducedMotion,isMobile],revertOnUpdate:true})
  return { refresh, paint, reducedMotion }
}
