import clsx from 'clsx'
import sharedStyles from './Shared.module.css'
import gardenRevealStyles from './GardenReveal.module.css'
import styles from './Tour.module.css'
import { Facade } from './CinematicHome'
import { animate } from 'animejs'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Check, Minus, Plus, Sun, Moon } from 'lucide-react'
import { DAY, ENTRANCES, FACADE, FACILITIES, FAQS, FOUNTAIN, GATE, NIGHT, OVERVIEW, SITE_META } from '../../../constant/site'

import { GardenReveal } from './GardenReveal'
import { Picture, PhotoLabel } from './Views'
import type { OpenForm } from './RequestForm'

export function Actions({ open, areaId }: { open: OpenForm; areaId?: string }) {
  return <div data-actions className={sharedStyles.actions}>
    <button data-btn className={sharedStyles.btn} onClick={() => open({ kind: 'booking', areaId })}>Book the venue <ArrowUpRight /></button>
    <button data-link className={sharedStyles.link} onClick={() => open({ kind: 'enquire' })}>Make an enquiry <ArrowUpRight /></button>
  </div>
}

export function Hero() {
  const { reducedMotion } = useMotionPrefs()
  return <GardenStage key={String(reducedMotion)} reducedMotion={reducedMotion} />
}

function GardenStage({ reducedMotion }: { reducedMotion: boolean }) {
  const wings = useRef<SVGGElement>(null)
  const tour = useRef<HTMLAnchorElement>(null)
  const [scene, setScene] = useState<boolean | undefined>(reducedMotion ? false : undefined)
  const stage = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(() => !reducedMotion && (!location.hash || location.hash === '#top'))

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(stage.current!)
    return () => observer.disconnect()
  }, [])

  // Release the curtain as soon as the responsive opening frame is decoded.
  // A slow connection must never lock navigation behind the WebGL download.
  useEffect(() => {
    if (!loading) return
    const root = document.documentElement
    root.classList.add('is-revealing')
    const timer = window.setTimeout(() => setLoading(false), 3000)
    return () => {
      window.clearTimeout(timer)
      root.classList.remove('is-revealing')
    }
  }, [loading])

  const [stream, setStream] = useState(false)
  useEffect(() => {
    if (loading || !visible || scene !== undefined) return
    // Let the doors start opening before importing Three or starting any model.
    const timer = window.setTimeout(() => setStream(true), 450)
    return () => window.clearTimeout(timer)
  }, [visible, loading, scene])

  useEffect(() => {
    if (reducedMotion || !wings.current) return
    const flutter = animate(wings.current, {
      scaleX: [1, 0.38, 1, 0.55, 1], duration: 850, loopDelay: 1600, loop: true, ease: 'inOutSine',
    })
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) flutter.play()
      else flutter.pause()
    })
    observer.observe(tour.current!)
    return () => { observer.disconnect(); flutter.revert() }
  }, [reducedMotion])

  return <section data-hero data-dark className={clsx(gardenRevealStyles.hero, sharedStyles.dark)} id="top">
    <div ref={stage} data-hero-stage className={gardenRevealStyles.heroStage} data-loading={loading}>
      <div className={gardenRevealStyles.heroScene}>
        {(loading || visible || scene === true) && <picture>
          <source media="(max-width: 699px) and (orientation: portrait)" srcSet="/images/opening-portrait.webp" />
          <source media="(max-aspect-ratio: 4/3)" srcSet="/images/opening-tablet.webp" />
          <img className={gardenRevealStyles.opening} src="/images/opening-wide.webp" alt=""
            fetchPriority="high" decoding="async" onLoad={() => setLoading(false)} onError={() => setLoading(false)} />
        </picture>}
        {(scene === true || (scene === undefined && visible && stream)) && <Facade onReady={setScene} />}
      </div>
      <div data-hero-shade className={gardenRevealStyles.heroShade} />
      <div data-hero-content className={gardenRevealStyles.heroContent}>

        <h1>Where nature<br /><em>celebrates with you.</em></h1>
        <p className={gardenRevealStyles.intro}>Convention hall &amp; rooftop garden</p>
      </div>
      <a ref={tour} data-tour-link className={gardenRevealStyles.tourLink} href="#entrances" inert={loading}>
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
      {!reducedMotion && <GardenReveal loading={loading} progress={loading ? null : 1} skip={() => {
        setLoading(false)
        setScene(false)
        requestAnimationFrame(() => tour.current?.focus({ preventScroll: true }))
      }} />}

    </div>
  </section>
}

export function Entrances({ open }: { open: OpenForm }) {
  const [active, setActive] = useState(0)
  const src = active ? FOUNTAIN : GATE
  return <section data-wrap className={clsx(styles.entry, sharedStyles.section, sharedStyles.wrap, sharedStyles.split)} id="entrances">
    <figure className={sharedStyles.arch}><div data-frame data-drift className={sharedStyles.frame}><Picture key={src} src={src} alt={ENTRANCES[active].headline} /></div><PhotoLabel src={src} /></figure>
    <div>
      <h2>Two entrances.<br /><em>One warm welcome.</em></h2>
      <div data-sequence className={styles.choices} role="group" aria-label="Choose entrance">{ENTRANCES.map((item, i) => <button key={item.id} aria-pressed={active === i} onClick={() => setActive(i)}>{active === i && <Check size={14} />}{item.label}</button>)}</div>
      <p aria-live="polite"><span key={active} className={styles.selection}>{ENTRANCES[active].description}</span></p>
      <div data-actions className={sharedStyles.actions}><a href="#spaces" data-btn className={sharedStyles.btn}>Explore spaces <ArrowDownRight /></a>
        <button data-link className={sharedStyles.link} onClick={() => open({ kind: 'enquire', message: ENTRANCES[active].prefill })}>Ask for directions <ArrowUpRight /></button></div>
    </div>
  </section>
}

export function Facts() {
  return <section id="venue" data-wrap className={clsx(styles.facts, sharedStyles.wrap, 'px-0!')}>
    <h2 className='text-nowrap'>Plan your day<em> at a glance.</em></h2>
    <a href="/spaces/hall"><strong>30 ft</strong>Vaulted ceiling</a>
    <a href="/amenities#green-rooms"><strong>Two</strong>Private green rooms</a>
    <a href="/amenities#parking"><strong className='text-nowrap'>On site</strong>Guest parking</a>

  </section>
}

export function Gardens() {
  return <section id="details" data-wrap className={clsx(styles.garden, sharedStyles.wrap, sharedStyles.section)}>
    <figure><div data-frame data-drift className={sharedStyles.frame}><Picture src="/images/ref-well.jpeg" alt="A flowering canopy over a stone well" /></div><PhotoLabel src="/images/ref-well.jpeg" /></figure>
    <div><h2>A moment<br /><em>in the garden.</em></h2>
      <p>Follow the water to a quiet corner beneath the pergola, with space for up to 15 guests.</p>
      <a data-link className={sharedStyles.link} href="/gallery?category=gardens">View garden photos <ArrowUpRight /></a>
    </div>
    <figure><div data-frame data-drift className={sharedStyles.frame}><Picture src={FOUNTAIN} alt="A carved fountain and water lilies" /></div><PhotoLabel src={FOUNTAIN} /></figure>
  </section>
}

export function Dining({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const [night, setNight] = useState<boolean | null>(null)
  const Heading = full ? 'h1' : 'h2'
  return <section id="dining" data-dining-scene data-dark className={clsx(styles.diningScene, sharedStyles.split, sharedStyles.dark)}>
    <div className={styles.diningText}>
      <Heading>Gather around<br /><em>the table.</em></Heading>
      <p>Share a meal in the open-air pavilion, served from an enclosed vegetarian kitchen.</p>
      {full && <p>Separate areas for preparation, storage, cooking and washing support the service counter. Ask the team about dining arrangements for your event.</p>}
      <div data-actions className={sharedStyles.actions}>
        {!full && <a href="/dining" data-btn className={sharedStyles.btn}>Explore dining <ArrowUpRight /></a>}
        <button data-link className={sharedStyles.link} onClick={() => open({ kind: 'enquire', message: 'Could you tell me about catering at Aarambika?' })}>Ask about catering <ArrowUpRight /></button>
      </div>
    </div>
    <figure>
      <div data-frame className={sharedStyles.frame}><Picture src={DAY} alt="Dining pavilion by day" /></div>
      <div data-frame className={clsx(sharedStyles.frame, styles.night)} style={night === null ? undefined : { clipPath: night ? 'none' : 'inset(0 100% 0 0)' }}><Picture src={NIGHT} alt="The pavilion lit up at dusk" /></div>
      <div className={styles.timeSwitch}><button aria-pressed={night === false} onClick={() => setNight(false)}><Sun /> Day</button><button aria-pressed={night === true} onClick={() => setNight(true)}><Moon /> Dusk</button></div>
      <PhotoLabel src={DAY} />
    </figure>
  </section>
}

export function Amenities({ full = false }: { full?: boolean }) {
  const [active, setActive] = useState(() => FACILITIES.find(item => '#' + item.id === location.hash) || FACILITIES[0])
  const Heading = full ? 'h1' : 'h2'
  return <section data-wrap className={clsx(sharedStyles.wrap, sharedStyles.section, sharedStyles.split, styles.facilities)} id="amenities">
    <figure><Picture src={OVERVIEW} alt="Illustrative view of the grounds" /><PhotoLabel src={OVERVIEW} />
      {FACILITIES.map(item => <button style={{ left: item.x + '%', top: item.y + '%' }} key={item.id} aria-pressed={item === active} aria-label={'Show ' + item.label} className={styles.marker} onClick={() => setActive(item)}><Plus /></button>)}
    </figure>
    <div>
      <Heading>Guest <em>facilities</em></Heading>
      <div data-sequence className={styles.facilityList}>{FACILITIES.map(item => <button key={item.id} aria-pressed={active === item} onClick={() => setActive(item)}>{item.label}</button>)}</div>
      <p aria-live="polite"><span key={active.id} className={styles.selection}>{active.summary}</span></p>
      <a data-link className={sharedStyles.link} href={full ? '/contact' : '/amenities'}>{full ? 'Plan a visit' : 'View all amenities'} <ArrowUpRight /></a>
    </div>
  </section>
}

export function Location({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const Heading = full ? 'h1' : 'h2'
  return <section data-dark className={clsx(styles.location, sharedStyles.split, sharedStyles.dark)} id="location">
    <div className={styles.locationText}>
      <Heading>Find us in<br /><em>Bengaluru.</em></Heading>
      <p>Choose an entrance and our team will share directions for your visit.</p>
      <div data-sequence>{ENTRANCES.map(entry => <button className={styles.approach} key={entry.id} onClick={() => open({ kind: 'enquire', message: entry.prefill })}>
        <span>{entry.label}</span><span>Ask for directions <ArrowUpRight /></span>
      </button>)}
      </div>
      <button data-btn className={sharedStyles.btn} onClick={() => open({ kind: 'enquire', message: SITE_META.announcementPrefill })}>Request a visit <ArrowUpRight /></button>
    </div>
    <figure><div data-frame data-drift className={sharedStyles.frame}><Picture src={GATE} alt="The timber gate at sunset" /></div><PhotoLabel src={GATE} /></figure>
  </section>
}

export function Questions({ open, full = false }: { open: OpenForm; full?: boolean }) {
  const [active, setActive] = useState('')
  const Heading = full ? 'h1' : 'h2'
  return <section data-wrap className={clsx(sharedStyles.wrap, sharedStyles.section, sharedStyles.split, styles.questions)} id="faq">
    <div><Heading>Before <em>you visit.</em></Heading>{!full && <a href="/faq" data-link className={sharedStyles.link}>All questions <ArrowUpRight /></a>}</div>
    <div data-sequence>{FAQS.map(item => <div className={styles.qa} key={item.id}>
      <button aria-expanded={active === item.id} aria-controls={'answer-' + item.id} onClick={() => setActive(active === item.id ? '' : item.id)}>
        {item.question}{active === item.id ? <Minus /> : <Plus />}
      </button>
      <div id={'answer-' + item.id} hidden={active !== item.id}>
        <p>{item.answer}</p>
        <div data-actions className={sharedStyles.actions}>
          <button data-link className={sharedStyles.link} onClick={() => open({ kind: 'enquire', message: item.question })}>Ask our team <ArrowUpRight /></button>
          {item.showBookingLink && <button data-link className={sharedStyles.link} onClick={() => open({ kind: 'booking' })}>Booking <ArrowUpRight /></button>}
        </div>
      </div>
    </div>)}</div>
  </section>
}

export function Invitation({ open }: { open: OpenForm }) {
  return <section data-dark className={clsx(styles.invitation, sharedStyles.dark)} id="invitation">
    <div data-frame className={sharedStyles.frame}><Picture src={FACADE} alt="Evening study of the Aarambika facade" /></div>
    <div data-wrap className={sharedStyles.wrap}><h2>Have a date<br /><em>in mind?</em></h2>
      <p>Share your preferred date and our team will call you.</p>
      <Actions open={open} />
    </div>
    <PhotoLabel src={FACADE} />
  </section>
}
