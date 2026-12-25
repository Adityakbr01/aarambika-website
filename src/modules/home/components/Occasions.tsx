import clsx from 'clsx'
import sharedStyles from './Shared.module.css'
import styles from './Occasions.module.css'
import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { EVENTS } from '../../../constant/site'
import { PhotoLabel, Picture } from './Views'
import { useGSAP, gsap } from '../../../lib/gsap'
import { revealWords } from '../../../lib/sheryText'
import { getLenis } from '../../../hooks/useSmoothScroll'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { headerHeight, jumpTo } from './useJourney'
import type { OpenForm } from './RequestForm'

export function Occasions({ open, full = false }: {open: OpenForm; full?: boolean}) {
  const section = useRef<HTMLElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({start:true,end:false})
  const { reducedMotion } = useMotionPrefs()
  const touch = useRef({ x: 0, y: 0 })
  useGSAP(() => {
    if (full) return
    const host = section.current!
    const el = row.current!
    const panel = el.parentElement!
    const cards = [...el.querySelectorAll('article')]
    const images = cards.map(card => card.querySelector<HTMLElement>('[data-occasion-image] img'))
    let centers: number[] = []
    let distance = 0
    let header = 0
    const read = () => {
      const x = el.scrollLeft
      const width = el.clientWidth
      const start = x < 2
      const end = x >= distance - 2
      setEdges(old => old.start === start && old.end === end ? old : {start,end})
      if (reducedMotion) return
      panel.style.setProperty('--progress', String((width + x) / Math.max(1, width + distance)))
      images.forEach((image, i) => {
        const delta = (x + width / 2 - centers[i]) / width
        if (image && Math.abs(delta) <= 1) image.style.translate = (delta * 5) + '% 0'
      })
    }
    const sync = () => {
      if (!host.hasAttribute('data-track')) return
      const offset = header - host.getBoundingClientRect().top
      const target = Math.max(0, Math.min(distance, offset))
      if (Math.abs(el.scrollLeft - target) >= 0.5) el.scrollLeft = target
    }
    // A horizontal trackpad gesture must advance the same scroll position
    // as a vertical wheel gesture, otherwise the next page scroll jumps back.
    const wheel = (event: WheelEvent) => {
      if (!host.hasAttribute('data-track') || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      if (Math.abs(host.getBoundingClientRect().top - header + el.scrollLeft) > 2) return
      event.preventDefault()
      window.scrollBy(0, event.deltaX)
    }
    const measure = () => {
      distance = el.scrollWidth - el.clientWidth
      header = headerHeight()
      centers = cards.map(card => card.offsetLeft + card.offsetWidth / 2)
      const content = el.getBoundingClientRect().bottom - panel.firstElementChild!.getBoundingClientRect().top
      const pin = !reducedMotion && distance > 1 && content + 18 <= innerHeight - header
      host.toggleAttribute('data-track', pin)
      host.style.setProperty('--travel', distance + 'px')
      sync()
      read()
    }
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    resize.observe(panel.firstElementChild!)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', sync, { passive: true })
    el.addEventListener('scroll', read)
    el.addEventListener('wheel', wheel, { passive: false })
    measure()

    const animations: gsap.core.Tween[] = []
    const restoreWords: (() => void)[] = []
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const card = entry.target
        observer.unobserve(card)
        if (card.contains(document.activeElement)) continue
        animations.push(
          gsap.from(card, { y: 24, scale: 0.96, duration: 0.8, ease: 'power3.out', clearProps: 'transform' }),
        )
        restoreWords.push(revealWords(card.querySelector('h3')!))
      }
    })
    if (!reducedMotion) cards.forEach(card => observer.observe(card))
    return () => {
      animations.forEach(animation => animation.revert())
      restoreWords.forEach(restore => restore())
      observer.disconnect()
      resize.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', sync)
      el.removeEventListener('scroll', read)
      el.removeEventListener('wheel', wheel)
      images.forEach(image => image?.style.removeProperty('translate'))
      host.removeAttribute('data-track')
    }
  }, { scope: section, dependencies: [full, reducedMotion], revertOnUpdate: true })

  function move(distance: number, instant = false) {
    const el = row.current!
    const x = Math.max(0, Math.min(distance, el.scrollWidth - el.clientWidth))
    if (section.current?.hasAttribute('data-track')) {
      const lenis = getLenis()
      if (instant || !lenis) jumpTo(section.current, x - headerHeight())
      else lenis.scrollTo(section.current, {offset: x - headerHeight(), duration: 0.75})
    } else el.scrollTo({left:x, behavior: reducedMotion || instant ? 'instant' : 'smooth'})
  }
  const step = (dir: number) => {
    const el = row.current!
    const second = el.children[1] as HTMLElement | undefined
    if (second) move(el.scrollLeft + dir * (second.offsetLeft - (el.children[0] as HTMLElement).offsetLeft))
  }
  const Heading = full ? 'h1' : 'h2'
  return <section ref={section} data-occasions={!full || undefined} className={full ? clsx(styles.eventList, sharedStyles.section, sharedStyles.wrap) : styles.occasions} id="celebrations">
    <div data-occasion-panel={!full || undefined} className={full ? '' : clsx(styles.occasionPanel, sharedStyles.wrap)}>
      <div className={sharedStyles.rowTitle}>
        <Heading>What brings <em>you together?</em></Heading>
        {!full && !(edges.start && edges.end) && <div data-actions className={sharedStyles.actions}>
          <button className={sharedStyles.circle} disabled={edges.start} aria-label="Previous occasion" onClick={() => step(-1)}><ArrowLeft/></button>
          <button className={sharedStyles.circle} disabled={edges.end} aria-label="Next occasion" onClick={() => step(1)}><ArrowRight/></button>
        </div>}
      </div>
      <div data-occasion-row className={styles.occasionRow} ref={row} data-lenis-prevent-horizontal
        onTouchStart={event => {
          touch.current = {x: event.touches[0].clientX, y: event.touches[0].clientY}
        }}
        onTouchEnd={event => {
          if (!section.current?.hasAttribute('data-track')) return
          const dx = touch.current.x - event.changedTouches[0].clientX
          const dy = touch.current.y - event.changedTouches[0].clientY
          if (Math.abs(dx) > Math.max(36, Math.abs(dy))) step(dx > 0 ? 1 : -1)
        }}>
        {EVENTS.map(event => <article key={event.id} onFocus={e => {
          if (full || !e.target.matches(':focus-visible')) return
          const card = e.currentTarget
          const el = row.current!
          if (card.offsetLeft < el.scrollLeft || card.offsetLeft + card.offsetWidth > el.clientWidth + el.scrollLeft) move(card.offsetLeft, true)
        }}>
          <div data-occasion-image className={styles.occasionImage}><Picture src={event.image} alt={event.imageAlt}/><PhotoLabel src={event.image}/></div>
          <h3 aria-label={event.label}>{full || reducedMotion ? event.label : event.label.split(' ').map((word, i) =>
            <span aria-hidden="true" key={i}>{i > 0 && ' '}<span data-word className={styles.word}>{word}</span></span>)}</h3>
          <p>{event.blurb}</p>
          <button data-link className={sharedStyles.link} onClick={() => open({kind:'booking',eventId:event.id})}>Plan this event <ArrowUpRight/></button>
        </article>)}
      </div>
    </div>
  </section>
}
