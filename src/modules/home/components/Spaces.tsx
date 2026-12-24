import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, Box, Minus, Plus, RotateCcw, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { HALL, ROOF } from '../../../constant/site'
import { Dialog, PhotoLabel, Picture } from './Views'
import { headerHeight, jumpTo } from './useJourney'
import type { OpenForm } from './RequestForm'

const views = [
  { title: 'Grand Convention Hall', label: 'Grand Hall', src: HALL, href: '/spaces/hall', area: 'grand-hall',
    text: 'A 30-foot timber ceiling and tall arched windows frame the ceremony. The hall accommodates up to 400 guests including dining, subject to confirmation.' },
  { title: 'Rooftop Garden', label: 'Rooftop', src: ROOF, href: '/spaces/roof-garden', area: 'rooftop-garden',
    text: 'Gather under open skies for a smaller ceremony or an evening reception. Ask our team about terrace seating and separate rooftop dining.' },
]
type Paint = (host: HTMLElement, src: string, z: number, x: number, y: number) => void

function Explorer({ index, paint, close }: {index: number; paint: Paint; close: () => void}) {
  const [active, setActive] = useState(index)
  const [zoom,setZoom] = useState(0.32)
  const [angle,setAngle] = useState(0)
  const [tilt,setTilt] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  const clamp = (v:number) => Math.max(-1,Math.min(1,v))
  const reset = () => {setAngle(0);setTilt(0);setZoom(0.32)}
  useLayoutEffect(() => {
    const draw = () => paint(host.current!,views[active].src,zoom,angle,tilt)
    draw()
    window.addEventListener('resize',draw)
    return () => window.removeEventListener('resize',draw)
  }, [angle,tilt,zoom,active,paint])
  return <Dialog className="explorer" label="Explore spaces" close={close}>
    <button className="close circle" onClick={close} aria-label="Exit viewer"><X/></button>
    <div className="pan" onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      setAngle(x => clamp(x - e.movementX/240))
      setTilt(y => clamp(y + e.movementY/200))
    }}>
      <div ref={host} key={active} className="frame"><Picture src={views[active].src} alt={views[active].title} eager/></div>
    </div>
    <div className="view-controls">
      <p>Concept render · Drag to look around</p>
      <div className="actions">{views.map((view,i) => <button className="link" aria-pressed={i === active} key={view.area} onClick={() => {setActive(i);reset()}}>{view.label}</button>)}</div>
      <div className="actions">
        <button className="circle" aria-label="Look left" onClick={() => setAngle(clamp(angle-0.25))}><ChevronLeft/></button>
        <button className="circle" aria-label="Zoom out" onClick={() => setZoom(Math.max(0,zoom-0.25))}><Minus/></button>
        <button className="circle" aria-label="Reset view" onClick={reset}><RotateCcw/></button>
        <button className="circle" aria-label="Zoom in" onClick={() => setZoom(Math.min(1.4,zoom+0.25))}><Plus/></button>
        <button className="circle" aria-label="Look right" onClick={() => setAngle(clamp(angle+0.25))}><ChevronRight/></button>
      </div>
    </div>
  </Dialog>
}

export function Spaces({ roof, setRoof, open, paint, refresh }: {
  roof: boolean; setRoof: (roof:boolean) => void; open: OpenForm; paint: Paint; refresh: () => void
}) {
  const section = useRef<HTMLElement>(null)
  const [explore,setExplore] = useState(false)
  const current = views[Number(roof)]
  const select = (next: boolean) => {
    const el = section.current!
    const travel = el.offsetHeight - el.firstElementChild!.getBoundingClientRect().height
    if (travel > 1) jumpTo(el, -headerHeight() + (next ? travel : 0))
    setRoof(next)
  }
  useLayoutEffect(() => { if (!explore) refresh() }, [roof,explore,refresh])
  return <section className="rooms dark" id="spaces" ref={section}>
    <div className="room-panel">
      <div className="room-visual frame" data-roof={roof}><Picture src={current.src} alt={current.title}/></div>
      <div className="wrap room-content">
        <div className="choices" role="group" aria-label="Choose a space">{views.map((view,i) =>
          <button key={view.area} aria-pressed={Number(roof) === i} onClick={() => select(i === 1)}>{view.label}</button>)}</div>
        <div aria-live="polite"><h2>{roof ? <>Rooftop <em>Garden</em></> : <>Grand<br/><em>Convention Hall</em></>}</h2>
        <p>{current.text}</p></div>
        <div className="actions">
          <a className="btn" href={current.href}>View {roof ? 'rooftop' : 'hall'} <ArrowUpRight/></a>
          <button className="link" onClick={() => open(roof ? {kind:'enquire',message:'I’d like to ask about the rooftop garden.'} : {kind:'booking',areaId:current.area})}>{roof ? 'Enquiry' : 'Booking'} <ArrowUpRight/></button>
        </div>
      </div>
      <button className="explore link" onClick={() => setExplore(true)}><Box/> Explore view</button>
      <PhotoLabel src={current.src}/>
    </div>
    {explore && <Explorer index={Number(roof)} paint={paint} close={() => setExplore(false)}/>}
  </section>
}
