import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { EVENTS } from '../../../constant/site'
import { PhotoLabel, Picture } from './Views'
import { headerHeight, jumpTo } from './useJourney'
import type { OpenForm } from './RequestForm'

export function Occasions({ open, full = false }: {open: OpenForm; full?: boolean}) {
  const section = useRef<HTMLElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({start:true,end:false})
  useEffect(() => {
    if (full) return
    const el = row.current!
    function read() {
      const start = el.scrollLeft < 2
      const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2
      setEdges(old => old.start === start && old.end === end ? old : {start,end})
    }
    const observer = new ResizeObserver(read)
    observer.observe(el)
    el.addEventListener('scroll',read)
    return () => { observer.disconnect(); el.removeEventListener('scroll',read) }
  }, [full])
  function move(distance: number) {
    const el = row.current!
    const x = Math.max(0, Math.min(distance, el.scrollWidth - el.clientWidth))
    if (section.current?.hasAttribute('data-track')) jumpTo(section.current, x - headerHeight())
    else el.scrollTo({left:x, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }
  const step = (dir: number) => {
    const el = row.current!
    const second = el.children[1] as HTMLElement | undefined
    if (second) move(el.scrollLeft + dir * (second.offsetLeft - (el.children[0] as HTMLElement).offsetLeft))
  }
  const Heading = full ? 'h1' : 'h2'
  return <section ref={section} className={full ? 'event-list section wrap' : 'occasions'} id="celebrations">
    <div className={full ? '' : 'occasion-panel wrap'}>
      <div className="row-title">
        <Heading>What brings <em>you together?</em></Heading>
        {!full && !(edges.start && edges.end) && <div className="actions">
          <button className="circle" disabled={edges.start} aria-label="Previous occasion" onClick={() => step(-1)}><ArrowLeft/></button>
          <button className="circle" disabled={edges.end} aria-label="Next occasion" onClick={() => step(1)}><ArrowRight/></button>
        </div>}
      </div>
      <div className="occasion-row" ref={row} data-lenis-prevent-horizontal>
        {EVENTS.map(event => <article key={event.id} onFocus={e => {
          if (full || !e.target.matches(':focus-visible')) return
          const card = e.currentTarget
          const el = row.current!
          if (card.offsetLeft < el.scrollLeft || card.offsetLeft + card.offsetWidth > el.clientWidth + el.scrollLeft) move(card.offsetLeft)
        }}>
          <div className="occasion-image"><Picture src={event.image} alt={event.imageAlt}/><PhotoLabel src={event.image}/></div>
          <h3>{event.label}</h3><p>{event.blurb}</p>
          <button className="link" onClick={() => open({kind:'booking',eventId:event.id})}>Plan this event <ArrowUpRight/></button>
        </article>)}
      </div>
    </div>
  </section>
}
