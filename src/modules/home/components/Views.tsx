import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
  const frame = frames[src]
  if (!frame && src !== GATE) return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  const [x,y,w,h,width,height] = frame || [0,0,1280,856,856,1280]
  return <svg className="picture" viewBox={[x,y,w,h].join(' ')} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt} preserveAspectRatio="xMidYMid slice">
    <image href={src.split('#')[0]} width={width} height={height} transform={src === GATE ? 'translate(0 856) rotate(-90)' : undefined}/>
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
  return <dialog className={className} ref={ref} aria-label={label} data-lenis-prevent onCancel={e => { e.preventDefault(); close() }}>
    {children}
  </dialog>
}

export function PhotoLabel({ src }: {src: string}) {
  const label = src.includes('provided-') || /ref-(well|path|sculpture|fountain)/.test(src)
    ? 'Design reference' : src.includes('ref-') ? 'Architectural render' : 'Concept render'
  return <span className="photo-label">{label}</span>
}

export function Gallery({ full = false }: { full?: boolean }) {
  const [filter, setFilter] = useState(() => {
    const query = new URLSearchParams(location.search).get('category')
    return (full && GALLERY_CATEGORIES.find(name => name.toLowerCase() === query?.toLowerCase())) || 'All'
  })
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
    return <button key={item.id} className="tile" onClick={() => setCurrent(index)} aria-label={'Open ' + item.title}>
      <Picture src={item.src} alt={item.alt}/><PhotoLabel src={item.src}/>
      <span className="tile-name">{item.title}<Expand size={18}/></span>
    </button>
  }
  const visible = full ? items : items.slice(0,6)
  return <section className="gallery wrap section" id="gallery">
    <div className="row-title"><Heading>Take a <em>closer look.</em></Heading>
      {!full && <a className="link" href={'/gallery?category=' + filter.toLowerCase()}>View gallery <ArrowUpRight/></a>}
    </div>
    <div className="filters" role="group" aria-label="Gallery categories">
      {GALLERY_CATEGORIES.map(name => <button key={name} aria-pressed={name === filter} onClick={() => choose(name)}>{name}</button>)}
    </div>
    <div className={'photos count-' + visible.length}>{visible.map(tile)}</div>
    {current !== null && <Dialog className="lightbox" close={() => setCurrent(null)} label="Gallery image viewer">
      <div className="viewer" onKeyDown={e => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }} onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => {
        const delta = e.changedTouches[0].clientX - touch.current
        if (Math.abs(delta) > 55) go(delta > 0 ? -1 : 1)
      }}>
        <button className="close circle" onClick={() => setCurrent(null)} aria-label="Close gallery"><X/></button>
        <div className="enlarged"><Picture eager src={items[current].src} alt={items[current].alt}/></div>
        <div className="caption" aria-live="polite">
          <div><PhotoLabel src={items[current].src}/><h3>{items[current].title}</h3><p>{items[current].caption}</p></div>
          <div className="actions"><button className="circle" onClick={() => go(-1)} aria-label="Previous photo"><ArrowLeft/></button>
            {current + 1} of {items.length}<button className="circle" onClick={() => go(1)} aria-label="Next photo"><ArrowRight/></button></div>
        </div>
      </div>
    </Dialog>}
  </section>
}
