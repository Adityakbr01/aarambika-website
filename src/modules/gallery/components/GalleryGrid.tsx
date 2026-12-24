import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Expand, X } from 'lucide-react'
import { GALLERY, type GalleryCategory, type GalleryItem } from '../../../shared/content/site'
import { getLenis } from '../../../shared/lib/scroll'
import { cn } from '../../../shared/lib/utils'

export const GALLERY_CATEGORIES = ['All', 'Architecture', 'Gardens', 'Dining'] as const
type CategoryFilter = (typeof GALLERY_CATEGORIES)[number]

interface LightboxProps {
  items: GalleryItem[]
  index: number
  onClose: () => void
  onIndex: (index: number) => void
}

/** Full-screen concept-image viewer with keyboard and focus handling. Rendered in a portal. */
export function Lightbox({ items, index, onClose, onIndex }: LightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const item = items[index]

  const goPrev = useCallback(() => {
    onIndex((index - 1 + items.length) % items.length)
  }, [index, items.length, onIndex])

  const goNext = useCallback(() => {
    onIndex((index + 1) % items.length)
  }, [index, items.length, onIndex])

  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null
    const lenis = getLenis()
    lenis?.stop()
    document.body.classList.add('is-lightbox-open')
    closeRef.current?.focus({ preventScroll: true })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrev()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      } else if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button')
        if (!focusable.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.classList.remove('is-lightbox-open')
      lenis?.start()
      restoreRef.current?.focus?.({ preventScroll: true })
    }
  }, [goNext, goPrev, onClose])

  if (!item) return null

  return createPortal(
    <div
      ref={dialogRef}
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} — concept visual`}
    >
      <div className="lightbox__backdrop" onClick={onClose} aria-hidden="true" />
      <div className="lightbox__top">
        <p className="lightbox__count">
          {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
          <span className="lightbox__tag">Concept visual</span>
        </p>
        <button ref={closeRef} type="button" className="lightbox__close" onClick={onClose}>
          <X size={20} strokeWidth={1.5} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={goPrev} aria-label="Previous image">
        <ArrowLeft size={22} strokeWidth={1.4} aria-hidden="true" />
      </button>

      <figure className="lightbox__figure">
        <img key={item.id} src={item.src} alt={item.alt} className="lightbox__image" draggable={false} />
        <figcaption className="lightbox__caption">
          <span className="lightbox__category">{item.category}</span>
          <h2 className="lightbox__title">{item.title}</h2>
          <p className="lightbox__text">{item.caption}</p>
        </figcaption>
      </figure>

      <button type="button" className="lightbox__nav lightbox__nav--next" onClick={goNext} aria-label="Next image">
        <ArrowRight size={22} strokeWidth={1.4} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}

interface GalleryGridProps {
  items?: GalleryItem[]
  showFilters?: boolean
  /** Optional cap on visible items (filters still apply first). */
  limit?: number
  className?: string
}

/**
 * Concept-visual gallery used on the home page and the Gallery page.
 * Every image carries an explicit "Concept visual" label and opens in a keyboard-friendly lightbox.
 */
export function GalleryGrid({ items = GALLERY, showFilters = false, limit, className }: GalleryGridProps) {
  const [filter, setFilter] = useState<CategoryFilter>('All')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([])

  const filtered = useMemo(() => {
    const list = filter === 'All' ? items : items.filter((item) => item.category === (filter as GalleryCategory))
    return limit ? list.slice(0, limit) : list
  }, [filter, items, limit])

  const closeLightbox = useCallback(() => {
    setLightboxIndex((current) => {
      window.setTimeout(() => triggerRefs.current[current ?? 0]?.focus?.({ preventScroll: true }), 0)
      return null
    })
  }, [])

  return (
    <div className={cn('gallery', className)}>
      {showFilters && (
        <div className="gallery__filters" role="group" aria-label="Filter images by category">
          {GALLERY_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={cn('gallery__filter', filter === category && 'is-active')}
              aria-pressed={filter === category}
              onClick={() => {
                setFilter(category)
                setLightboxIndex(null)
              }}
            >
              {category}
            </button>
          ))}
        </div>
      )}

      <div className="gallery__grid">
        {filtered.map((item, index) => (
          <figure key={item.id} className={cn('gallery__item', `gallery__item--${item.id}`)}>
            <button
              type="button"
              ref={(node) => {
                triggerRefs.current[index] = node
              }}
              className="gallery__trigger"
              onClick={() => setLightboxIndex(index)}
              aria-label={`Open image: ${item.title} (concept visual)`}
            >
              <img src={item.src} alt={item.alt} loading="lazy" decoding="async" draggable={false} />
              <span className="gallery__hover" aria-hidden="true">
                <Expand size={20} strokeWidth={1.5} />
                <span>View</span>
              </span>
              <span className="concept-tag">Concept visual</span>
            </button>
            <figcaption className="gallery__caption">
              <span className="gallery__category">{item.category}</span>
              <span className="gallery__title">{item.title}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="gallery__empty">No concept visuals in this category yet.</p>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          items={filtered}
          index={lightboxIndex}
          onClose={closeLightbox}
          onIndex={setLightboxIndex}
        />
      )}
    </div>
  )
}
