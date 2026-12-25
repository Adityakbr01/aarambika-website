import { animate, stagger } from 'animejs'
import clsx from 'clsx'
import sharedStyles from './Shared.module.css'
import styles from './Views.module.css'
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Expand, X } from 'lucide-react'
import { DAY, FACADE, GALLERY_CATEGORIES, GALLERY_ITEMS, GATE, NIGHT, FOUNTAIN, type GalleryItem } from '../../../constant/site'
import { getLenis } from '../../../hooks/useSmoothScroll'

// Keep the supplied files intact. Frame the artwork inside each reference sheet.
const frames: Record<string, [number, number, number, number, number, number]> = {
  [FACADE]: [28, 28, 1544, 1000, 1600, 1328],
  [DAY]: [1, 290, 689, 474, 712, 1600],
  [NIGHT]: [1, 791, 689, 474, 712, 1600],
  [FOUNTAIN]: [45, 156, 680, 962, 774, 1280],
  '/images/ref-path.jpeg': [2, 162, 587, 650, 591, 1280],
  '/images/ref-well.jpeg': [4, 247, 745, 1000, 755, 1280],
  '/images/ref-sculpture.jpeg': [3, 175, 855, 928, 862, 1280],
}

export function Picture({ src, alt, eager = false }: {src: string; alt: string; eager?: boolean}) {
  // Nested SVG images don't inherit native img lazy loading.
  const loadImage = useCallback((image: SVGImageElement | null) => {
    if (!image) return
    const load = () => image.setAttribute('href', src.split('#')[0])
    if (eager || !window.IntersectionObserver) return load()
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      load()
    }, { rootMargin: '240px 0px' })
    observer.observe(image.ownerSVGElement!)
    return () => observer.disconnect()
  }, [src, eager])
  const frame = frames[src]
  if (!frame && src !== GATE) return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  const [x,y,w,h,width,height] = frame || [0,0,1280,856,856,1280]
  return <svg data-picture className={sharedStyles.picture} viewBox={[x,y,w,h].join(' ')} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt} preserveAspectRatio="xMidYMid slice">
    <image ref={loadImage} width={width} height={height} transform={src === GATE ? 'translate(0 856) rotate(-90)' : undefined}/>
  </svg>
}

export function Dialog({ className, label, close, children }: {className: string; label: string; close: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement as HTMLElement | null
    const y = window.scrollY
    document.documentElement.classList.add('is-modal-open')
    getLenis()?.stop()
    dialog.showModal()
    return () => {
      dialog.close()
      document.documentElement.classList.remove('is-modal-open')
      const lenis = getLenis()
      lenis?.start()
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
      else window.scrollTo(0, y)
      previous?.focus({ preventScroll: true })
    }
  }, [])
  return <dialog data-dialog className={className} ref={ref} aria-label={label} data-lenis-prevent onCancel={e => { e.preventDefault(); close() }}>
    {children}
  </dialog>
}

export function PhotoLabel({ src }: {src: string}) {
  const label = src.includes('provided-') || /ref-(well|path|sculpture|fountain)/.test(src)
    ? 'Design reference' : src.includes('ref-') ? 'Architectural render' : 'Concept render'
  return <span data-photo-label className={sharedStyles.photoLabel}>{label}</span>
}

export function Gallery({ full = false }: { full?: boolean }) {
  const [filter, setFilter] = useState(() => {
    const query = new URLSearchParams(location.search).get('category')
    return (full && GALLERY_CATEGORIES.find(name => name.toLowerCase() === query?.toLowerCase())) || 'All'
  })
  const photos = useRef<HTMLDivElement>(null)
  const previous = useRef(filter)
  useLayoutEffect(() => {
    if (previous.current === filter) return
    previous.current = filter
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tiles = animate(Array.from(photos.current!.children), {
      opacity: [0, 1], scale: [0.965, 1], y: [18, 0],
      delay: stagger(55), duration: 520, ease: 'out(3)',
    })
    return () => { tiles.revert() }
  }, [filter])
  const [current, setCurrent] = useState<number | null>(null)
  const items = GALLERY_ITEMS.filter(item => filter === 'All' || item.category === filter)
  const go = (step: number) => setCurrent(index => ((index ?? 0) + step + items.length) % items.length)
  const choose = (category: typeof filter) => {
    setFilter(category)
    if (full) history.replaceState(history.state, '', '/gallery?category=' + category.toLowerCase())
  }
  const Heading = full ? 'h1' : 'h2'
  const touch = useRef(0)
  function tile(item: GalleryItem, index: number) {
    return <button key={item.id} data-tile className={styles.tile} onClick={() => setCurrent(index)} aria-label={'Open ' + item.title}>
      <Picture src={item.src} alt={item.alt}/><PhotoLabel src={item.src}/>
      <span className={styles.tileName}>{item.title}<Expand size={18}/></span>
    </button>
  }
  const visible = full ? items : items.slice(0,6)
  return <section data-wrap className={clsx(sharedStyles.wrap, sharedStyles.section)} id="gallery">
    <div className={sharedStyles.rowTitle}><Heading>Take a <em>closer look.</em></Heading>
      {!full && <a data-link className={sharedStyles.link} href={'/gallery?category=' + filter.toLowerCase()}>View gallery <ArrowUpRight/></a>}
    </div>
    <div data-sequence className={styles.filters} role="group" aria-label="Gallery categories">
      {GALLERY_CATEGORIES.map(name => <button key={name} aria-pressed={name === filter} onClick={() => choose(name)}>{name}</button>)}
    </div>
    <div ref={photos} className={styles.photos}>{visible.map(tile)}</div>
    {current !== null && <Dialog className={styles.lightbox} close={() => setCurrent(null)} label="Gallery image viewer">
      <div className={styles.viewer} onKeyDown={e => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }} onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => {
        const delta = e.changedTouches[0].clientX - touch.current
        if (Math.abs(delta) > 55) go(delta > 0 ? -1 : 1)
      }}>
        <button className={clsx(sharedStyles.close, sharedStyles.circle)} onClick={() => setCurrent(null)} aria-label="Close gallery"><X/></button>
        <div key={current} className={styles.enlarged}><Picture eager src={items[current].src} alt={items[current].alt}/></div>
        <div className={styles.caption} aria-live="polite">
          <div><PhotoLabel src={items[current].src}/><h3>{items[current].title}</h3><p>{items[current].caption}</p></div>
          <div data-actions className={sharedStyles.actions}><button className={sharedStyles.circle} onClick={() => go(-1)} aria-label="Previous photo"><ArrowLeft/></button>
            {current + 1} of {items.length}<button className={sharedStyles.circle} onClick={() => go(1)} aria-label="Next photo"><ArrowRight/></button></div>
        </div>
      </div>
    </Dialog>}
  </section>
}
