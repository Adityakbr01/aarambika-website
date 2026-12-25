import { Facade, type GardenScene } from './CinematicHome'
import { animate } from 'animejs'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, ArrowDownRight, ArrowUpRight, Check, Minus, Plus, Sun, Moon } from 'lucide-react'
import { DAY, ENTRANCES, FACADE, FACILITIES, FAQS, FOUNTAIN, GATE, NIGHT, OVERVIEW, SITE_META } from '../../../constant/site'
import { preload } from 'react-dom'
import { GardenReveal } from './GardenReveal'
import { Picture, PhotoLabel } from './Views'
import type { OpenForm } from './RequestForm'

export function Actions({ open, areaId }: { open: OpenForm; areaId?: string }) {
  return <div className="actions">
    <button className="btn" onClick={() => open({ kind: 'booking', areaId })}>Book the venue <ArrowUpRight /></button>
    <button className="link" onClick={() => open({ kind: 'enquire' })}>Make an enquiry <ArrowUpRight /></button>
  </div>
}

export function Hero() {
  const { reducedMotion } = useMotionPrefs()
  return <GardenStage key={String(reducedMotion)} reducedMotion={reducedMotion} />
}

function GardenStage({ reducedMotion }: { reducedMotion: boolean }) {
  const wings = useRef<SVGGElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const tour = useRef<HTMLAnchorElement>(null)
  const ambience = useRef<HTMLAudioElement>(null)
  const flutterSound = useRef<HTMLAudioElement>(null)
  const [sound, setSound] = useState(false)
  const [scene, setScene] = useState<GardenScene | null | undefined>(reducedMotion ? null : undefined)
  const [progress, setProgress] = useState<number | null>(null)
  const loading = scene === undefined
  if (loading) preload('/models/aarambika-concept.glb', { as: 'fetch', crossOrigin: 'anonymous' })

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('is-revealing', loading)
    if (loading) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      const timer = window.setTimeout(() => setScene(null), 30000)
      return () => {
        window.clearTimeout(timer)
        root.classList.remove('is-revealing')
      }
    }
    return () => { root.classList.remove('is-revealing') }
  }, [loading])

  useEffect(() => {
    const garden = ambience.current!
    const birds = flutterSound.current!
    garden.volume = .45
    birds.volume = .65
    if (!sound) return
    let inView = true
    const sync = () => {
      if (document.hidden || !inView || document.querySelector('dialog[open]')) {
        garden.pause()
        birds.pause()
      } else {
        garden.play().catch(error => { if (error.name !== 'AbortError') setSound(false) })
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })
    observer.observe(stage.current!)
    const dialog = new MutationObserver(sync)
    dialog.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      observer.disconnect()
      dialog.disconnect()
      document.removeEventListener('visibilitychange', sync)
      garden.pause()
      birds.pause()
    }
  }, [sound])
  useEffect(() => {
    if (reducedMotion || !wings.current) return
    const flutter = animate(wings.current, {
      scaleX: [1, 0.38, 1, 0.55, 1], duration: 850, loopDelay: 1600, loop: true, ease: 'inOutSine',
    })
    return () => { flutter.revert() }
  }, [reducedMotion])

  return <section className="hero dark" id="top">
    <div ref={stage} className="hero-stage" data-loading={loading}>
      <div className={scene === null ? 'hero-scene garden-still' : 'hero-scene'}>
        {scene !== null && <Facade onReady={setScene} onProgress={setProgress} />}
      </div>
      {scene && <button className="garden-flight" aria-label="Release birds in the garden"
        onClick={event => {
          const box = event.currentTarget.getBoundingClientRect()
          const x = event.detail ? 2 * (event.clientX - box.left) / box.width - 1 : -.25
          const y = event.detail ? 1 - 2 * (event.clientY - box.top) / box.height : 0
          scene.release(x, y)
          if (sound && flutterSound.current) {
            const clip = flutterSound.current
            clip.currentTime = 0
            clip.play().catch(() => { /* Bird flight works even when playback is blocked. */ })
          }
        }}><span>Release birds</span></button>}
      <div className="hero-shade" />
      <div className="hero-content">

        <h1>Where nature<br /><em>celebrates with you.</em></h1>
        <p className="intro">Convention hall &amp; rooftop garden</p>
      </div>
      <a ref={tour} className="tour-link" href="#entrances" inert={loading}>
        <svg viewBox="-32 -24 64 48" width="58" aria-hidden="true">
          <g ref={wings}>
            {[1, -1].map(side => <g key={side} transform={`scale(${side} 1)`}>
              <path fill="currentColor" d="M1 3Q6-14 29-21Q30-4 16 2Q24 7 13 19Q4 18 1 3" />
              <path fill="none" stroke="#704a20" d="M1 3Q15-9 28-19M1 3L16 2M1 3L13 18" />
              <path fill="none" stroke="currentColor" d="M0 10V-4Q2-11 6-12" />
            </g>)}
          </g>
        </svg>
        Explore the venue <ArrowDownRight size={18} />
      </a>
      {!reducedMotion && <GardenReveal loading={loading} progress={progress} skip={() => {
        setScene(null)
        requestAnimationFrame(() => tour.current?.focus({ preventScroll: true }))
      }} />}
      <audio ref={ambience} src="/audio/garden-loop.mp3" loop preload="none" />
      <audio ref={flutterSound} src="/audio/wings.mp3" preload={sound ? 'auto' : 'none'} />
      <button className="garden-sound" aria-label="Garden sound" aria-pressed={sound} inert={loading}
        onClick={() => setSound(value => !value)}>
        {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
        Sound {sound ? 'on' : 'off'}
      </button>

    </div>
  </section>
}

export function Entrances({ open }: { open: OpenForm }) {
  const [active, setActive] = useState(0)
  const src = active ? FOUNTAIN : GATE
  return <section className="entry section wrap split" id="entrances">
    <figure className="arch"><div className="frame drift"><Picture src={src} alt={ENTRANCES[active].headline} /></div><PhotoLabel src={src} /></figure>
    <div>
      <h2>Two entrances.<br /><em>One warm welcome.</em></h2>
      <div className="choices" role="group" aria-label="Choose entrance">{ENTRANCES.map((item, i) => <button key={item.id} aria-pressed={active === i} onClick={() => setActive(i)}>{active === i && <Check size={14} />}{item.label}</button>)}</div>
      <p aria-live="polite">{ENTRANCES[active].description}</p>
      <div className="actions"><a href="#spaces" className="btn">Explore spaces <ArrowDownRight /></a>
        <button className="link" onClick={() => open({ kind: 'enquire', message: ENTRANCES[active].prefill })}>Ask for directions <ArrowUpRight /></button></div>
    </div>
  </section>
}

export function Facts() {
  return <section id="venue" className="facts wrap px-0!">
    <h2 className='text-nowrap'>Plan your day<em> at a glance.</em></h2>
    <a href="/spaces/hall"><strong>30 ft</strong>Vaulted ceiling</a>
    <a href="/amenities#green-rooms"><strong>Two</strong>Private green rooms</a>
    <a href="/amenities#parking"><strong className='text-nowrap'>On site</strong>Guest parking</a>

  </section>
}

export function Gardens() {
  return <section id="details" className="garden wrap section">
    <figure><div className="frame drift"><Picture src="/images/ref-well.jpeg" alt="A flowering canopy over a stone well" /></div><PhotoLabel src="/images/ref-well.jpeg" /></figure>
    <div><h2>A moment<br /><em>in the garden.</em></h2>
      <p>Follow the water to a quiet corner beneath the pergola, with space for up to 15 guests.</p>
      <a className="link" href="/gallery?category=gardens">View garden photos <ArrowUpRight /></a>
    </div>
    <figure><div className="frame drift"><Picture src={FOUNTAIN} alt="A carved fountain and water lilies" /></div><PhotoLabel src={FOUNTAIN} /></figure>
  </section>
}

export function Dining({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const [night, setNight] = useState<boolean | null>(null)
  const Heading = full ? 'h1' : 'h2'
  return <section id="dining" className="dining-scene split dark">
    <div className="dining-text">
      <Heading>Gather around<br /><em>the table.</em></Heading>
      <p>Share a meal in the open-air pavilion, served from an enclosed vegetarian kitchen.</p>
      {full && <p>Separate areas for preparation, storage, cooking and washing support the service counter. Ask the team about dining arrangements for your event.</p>}
      <div className="actions">
        {!full && <a href="/dining" className="btn">Explore dining <ArrowUpRight /></a>}
        <button className="link" onClick={() => open({ kind: 'enquire', message: 'Could you tell me about catering at Aarambika?' })}>Ask about catering <ArrowUpRight /></button>
      </div>
    </div>
    <figure>
      <div className="frame"><Picture src={DAY} alt="Dining pavilion by day" /></div>
      <div className="frame night" style={night === null ? undefined : { clipPath: night ? 'none' : 'inset(0 100% 0 0)' }}><Picture src={NIGHT} alt="The pavilion lit up at dusk" /></div>
      <div className="time-switch"><button aria-pressed={night === false} onClick={() => setNight(false)}><Sun /> Day</button><button aria-pressed={night === true} onClick={() => setNight(true)}><Moon /> Dusk</button></div>
      <PhotoLabel src={DAY} />
    </figure>
  </section>
}

export function Amenities({ full = false }: { full?: boolean }) {
  const [active, setActive] = useState(() => FACILITIES.find(item => '#' + item.id === location.hash) || FACILITIES[0])
  const Heading = full ? 'h1' : 'h2'
  return <section className="wrap section split facilities" id="amenities">
    <figure><Picture src={OVERVIEW} alt="Illustrative view of the grounds" /><PhotoLabel src={OVERVIEW} />
      {FACILITIES.map(item => <button style={{ left: item.x + '%', top: item.y + '%' }} key={item.id} aria-pressed={item === active} aria-label={'Show ' + item.label} className="marker" onClick={() => setActive(item)}><Plus /></button>)}
    </figure>
    <div>
      <Heading>Guest <em>facilities</em></Heading>
      <div className="facility-list">{FACILITIES.map(item => <button key={item.id} aria-pressed={active === item} onClick={() => setActive(item)}>{item.label}</button>)}</div>
      <p aria-live="polite">{active.summary}</p>
      <a className="link" href={full ? '/contact' : '/amenities'}>{full ? 'Plan a visit' : 'View all amenities'} <ArrowUpRight /></a>
    </div>
  </section>
}

export function Location({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const Heading = full ? 'h1' : 'h2'
  return <section className="location split dark" id="location">
    <div className="location-text">
      <Heading>Find us in<br /><em>Bengaluru.</em></Heading>
      <p>Choose an entrance and our team will share directions for your visit.</p>
      {ENTRANCES.map(entry => <button className="approach" key={entry.id} onClick={() => open({ kind: 'enquire', message: entry.prefill })}>
        <span>{entry.label}</span><span>Ask for directions <ArrowUpRight /></span>
      </button>)}
      <button className="btn" onClick={() => open({ kind: 'enquire', message: SITE_META.announcementPrefill })}>Request a visit <ArrowUpRight /></button>
    </div>
    <figure><div className="frame drift"><Picture src={GATE} alt="The timber gate at sunset" /></div><PhotoLabel src={GATE} /></figure>
  </section>
}

export function Questions({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const [active, setActive] = useState('')
  const Heading = full ? 'h1' : 'h2'
  return <section className="wrap section split questions" id="faq">
    <div><Heading>Before <em>you visit.</em></Heading>{!full && <a href="/faq" className="link">All questions <ArrowUpRight /></a>}</div>
    <div>{FAQS.map(item => <div className="qa" key={item.id}>
      <button aria-expanded={active === item.id} aria-controls={'answer-' + item.id} onClick={() => setActive(active === item.id ? '' : item.id)}>
        {item.question}{active === item.id ? <Minus /> : <Plus />}
      </button>
      <div id={'answer-' + item.id} hidden={active !== item.id}>
        <p>{item.answer}</p>
        <div className="actions">
          <button className="link" onClick={() => open({ kind: 'enquire', message: item.question })}>Ask our team <ArrowUpRight /></button>
          {item.showBookingLink && <button className="link" onClick={() => open({ kind: 'booking' })}>Booking <ArrowUpRight /></button>}
        </div>
      </div>
    </div>)}</div>
  </section>
}

export function Invitation({ open }: { open: OpenForm }) {
  return <section className="invitation dark" id="invitation">
    <div className="frame"><Picture src={FACADE} alt="Evening study of the Aarambika facade" /></div>
    <div className="wrap"><h2>Have a date<br /><em>in mind?</em></h2>
      <p>Share your preferred date and our team will call you.</p>
      <Actions open={open} />
    </div>
    <PhotoLabel src={FACADE} />
  </section>
}
