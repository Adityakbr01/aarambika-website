import clsx from 'clsx'
import sharedStyles from './Shared.module.css'
import styles from './LandingPage.module.css'
import tourStyles from './Tour.module.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, Menu, X } from 'lucide-react'
import { BrandMark } from '../../../components/BrandMark'
import { FluidWordmark } from '../../../components/FluidWordmark'
import { NAV_LINKS, FACADE, HALL, ROOF, SITE_META } from '../../../constant/site'
import { SplitText, gsap, useGSAP } from '../../../lib/gsap'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { getLenis } from '../../../hooks/useSmoothScroll'
import { Actions, Amenities, Dining, Entrances, Facts, Gardens, Hero, Invitation, Location, Questions } from './Tour'
import { Gallery, PhotoLabel, Picture } from './Views'
import { Occasions } from './Occasions'
import { Spaces } from './Spaces'
import { RequestForm, type OpenForm, type Selection } from './RequestForm'
import { headerHeight, jumpTo, useJourney } from './useJourney'
import { CinematicHome } from './CinematicHome'

const pages = {
  '/about': { title: 'About Aarambika', src: FACADE, text: 'Aarambika brings a Bali-inspired convention hall and a rooftop garden together in Bengaluru, Karnataka. From a carved entrance to a shaded dining pavilion, each space has its own part in your day.' },
  '/spaces/hall': { title: 'Grand Convention Hall', src: HALL, areaId: 'grand-hall', text: 'A 30-foot vaulted ceiling rises over the hall. Two private green rooms with attached restrooms give families a place to prepare. The venue accommodates up to 400 guests including dining, subject to confirmation.' },
  '/spaces/roof-garden': { title: 'Rooftop Garden', src: ROOF, areaId: 'rooftop-garden', text: 'An open-air setting for ceremonies and evening gatherings. Select the rooftop garden and rooftop dining separately in your request. The team will confirm seating and dining arrangements.' },
  '/privacy': { title: 'Privacy notice', src: FACADE, text: 'We store the details you send, the request time and the page you came from so the venue team can follow up. Sending a request does not reserve a date. You can use Enquiry to ask about your information or request a correction or deletion.' },
}
const formAtPath = (): Selection | null => {
  if (location.pathname === '/booking') return { kind: 'booking' }
  if (location.pathname === '/enquire') return { kind: 'enquire' }
  return null
}
function About({ title, src, text }: typeof pages['/about']) {
  const track = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLParagraphElement>(null)
  const { reducedMotion } = useMotionPrefs()

  useGSAP(() => {
    if (reducedMotion) return
    const paragraph = copy.current!
    const section = paragraph.closest('section')!
    const start = () => Math.max(0, paragraph.offsetTop - innerHeight * 0.55)
    const position = () => section.style.setProperty('--about-top', -start() + 'px')
    position()
    const split = SplitText.create(paragraph, { type: 'words,chars', tag: 'span' })
    gsap.from(split.chars, {
      color: '#babcb8',
      duration: 8,
      stagger: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: track.current,
        onRefreshInit: position,
        start,
        end: () => '+=' + (track.current!.offsetHeight - section.offsetHeight),
        scrub: true,
      },
    })
    return () => {
      split.revert()
      section.style.removeProperty('--about-top')
    }
  }, { scope: track, dependencies: [reducedMotion], revertOnUpdate: true })

  return <div ref={track} className={styles.aboutTrack}>
    <section className={clsx(sharedStyles.section, sharedStyles.wrap, sharedStyles.split, styles.detail)}>
      <figure><Picture src={src} alt={title} eager /><PhotoLabel src={src} /></figure>
      <div><h1>{title}</h1><p ref={copy}>{text}</p></div>
    </section>
  </div>
}

function Details({ path, open }: { path: string; open: OpenForm }) {
  if (path === '/about') return <About {...pages['/about']} />
  if (path === '/amenities') return <Amenities full />
  if (path === '/gallery') return <Gallery full />
  if (path === '/faq') return <Questions full open={open} />
  if (path === '/contact') return <Location full open={open} />
  if (path === '/celebrations') return <Occasions full open={open} />
  if (path === '/dining') return <Dining full open={open} />
  const page = pages[path as keyof typeof pages]
  if (!page) return <section data-wrap className={clsx(sharedStyles.wrap, sharedStyles.section)}><h1>Page not found</h1><a href="/" data-link className={sharedStyles.link}>Back to Aarambika</a></section>
  return <section data-wrap className={clsx(sharedStyles.section, sharedStyles.wrap, sharedStyles.split, styles.detail)}>
    <figure><Picture src={page.src} alt={page.title} eager /><PhotoLabel src={page.src} /></figure>
    <div><h1>{page.title}</h1><p>{page.text}</p></div>
  </section>
}

function FlipText({ children }: { children: string }) {
  return <span className={styles.flip}>
    <span>{children}</span>
    <span aria-hidden="true">{children}</span>
  </span>
}

function Footer({ open, home }: { open: OpenForm; home: boolean }) {
  const [year] = useState(() => new Date().getFullYear())
  return <footer data-dark className={sharedStyles.dark}>
    <div data-footer-panel className={styles.footerPanel}>
      <div data-wrap className={sharedStyles.wrap}>
        <div className={styles.footTop}>
          <div><a href="/" aria-label="Aarambika home"><BrandMark /></a>
            <p>A Bali-inspired convention hall and rooftop garden in Bengaluru.</p>
          </div>
          <div><h3>Venue</h3><a href="/about"><FlipText>About</FlipText></a><a href="/#spaces"><FlipText>Spaces</FlipText></a><a href="/spaces/hall"><FlipText>Grand Hall</FlipText></a><a href="/spaces/roof-garden"><FlipText>Rooftop Garden</FlipText></a></div>
          <div><h3>Plan</h3><a href="/celebrations"><FlipText>Celebrations</FlipText></a><a href="/dining"><FlipText>Dining</FlipText></a><a href="/amenities"><FlipText>Amenities</FlipText></a><a href="/gallery"><FlipText>Gallery</FlipText></a></div>
          <div><h3>Contact</h3><a href="/contact"><FlipText>Directions</FlipText></a><a href="/faq"><FlipText>FAQ</FlipText></a>
            <button onClick={() => open({ kind: 'booking' })}><FlipText>Booking</FlipText></button>
            <button onClick={() => open({ kind: 'enquire' })}><FlipText>Enquiry</FlipText></button>
          </div>
          <a className={sharedStyles.circle} aria-label="Back to top" href={home ? '#top' : '/'}><ArrowUp /></a>
        </div>
        <FluidWordmark text="Aarambika" />
        <div className={styles.copyright}><span>© {year} Aarambika</span><a href="/privacy"><FlipText>Privacy notice</FlipText></a></div>
      </div>
    </div>
  </footer>
}

export default function LandingPage() {
  const [path] = useState(() => formAtPath() ? '/' : location.pathname.replace(/\/$/, '') || '/')
  if (path === '/' && new URLSearchParams(location.search).has('studio')) return <CinematicHome />
  return <SitePage path={path} />
}

function SitePage({ path }: { path: string }) {
  const home = path === '/'
  const root = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(formAtPath)
  const [roof, setRoof] = useState(false)
  const { refresh, paint } = useJourney(root, setRoof)
  const headerToggle = useRef<HTMLButtonElement>(null)
  const open: OpenForm = options => {
    if (menu) headerToggle.current?.focus()
    setMenu(false)
    history.pushState({ request: true, ...options }, '', '/' + options.kind)
    setSelection(options)
  }
  const close = () => {
    if (history.state?.request) history.back()
    else {
      history.replaceState(null, '', path)
      setSelection(null)
    }
  }
  useEffect(() => {
    function pop() {
      setSelection(history.state?.request ? history.state : formAtPath())
      setMenu(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && menu) { setMenu(false); headerToggle.current?.focus() }
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('keydown', escape)
    }
  }, [menu])
  useLayoutEffect(() => {
    if (!selection) refresh()
    document.title = (selection ? selection.kind === 'booking' ? 'Booking request' : 'Make an enquiry' :
      home ? 'Where Nature Celebrates With You' : document.querySelector('h1')?.textContent) + ' | Aarambika'
  }, [selection, refresh, home])

  useEffect(() => {
    if (!home) return
    function navigate(hash: string) {
      const target = document.getElementById(hash.substring(1))
      if (!target) return
      setMenu(false)
      const isTop = hash === '#top'
      if (hash === '#spaces') setRoof(false)
      const lenis = getLenis()
      if (hash === '#entrances' && lenis) lenis.scrollTo(target, { offset: -headerHeight(), duration: 1.65 })
      else jumpTo(target, isTop ? 0 : -headerHeight())
      const focus = target.querySelector<HTMLElement>('h1,h2') || target
      focus.tabIndex = -1
      focus.focus({ preventScroll: true })
    }
    function click(e: MouseEvent) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      const link = e.target instanceof Element ? e.target.closest('a') : null
      if (!link?.hash || link.pathname !== '/' || link.origin !== location.origin) return
      e.preventDefault()
      history.replaceState(null, '', link.hash === '#top' ? '/' : '/' + link.hash)
      navigate(link.hash)
    }
    let live = true
    const initial = location.hash
    if (initial && !formAtPath()) document.fonts.ready.then(() => {
      if (live && location.hash === initial) { getLenis()?.resize(); navigate(initial) }
    })
    document.addEventListener('click', click)
    return () => { live = false; document.removeEventListener('click', click) }
  }, [home])

  const detail = pages[path as keyof typeof pages]
  const [now] = useState(() => Date.now())
  const notice = import.meta.env.VITE_PREVIEW_START && import.meta.env.VITE_PREVIEW_END &&
    now >= Date.parse(import.meta.env.VITE_PREVIEW_START) && now < Date.parse(import.meta.env.VITE_PREVIEW_END)
  return <div ref={root} data-journey={home || undefined} data-inner-page={!home || undefined} className={home ? sharedStyles.journey : sharedStyles.innerPage}>
    <a href="#main" className={sharedStyles.skip}>Skip to content</a>
    {home && notice && <div data-notice className={sharedStyles.notice}>{SITE_META.announcement}
      <button onClick={() => open({ kind: 'enquire', message: SITE_META.announcementPrefill })}>Request a visit <ArrowUpRight /></button></div>}
    <header className={menu ? styles.menuActive : ''}>
      <a href="/#top" aria-label="Aarambika home"><BrandMark /></a>
      <nav data-lenis-prevent={menu || undefined} id="nav" aria-label="Main navigation">
        {NAV_LINKS.map(item => <a key={item.href} href={'/' + item.href}><FlipText>{item.label}</FlipText></a>)}
        <a className={styles.mobileLink} href="/amenities"><FlipText>Amenities</FlipText></a>
        <a className={styles.mobileLink} href="/faq"><FlipText>FAQ</FlipText></a>
        <a className={styles.mobileLink} href="/booking"><FlipText>Booking</FlipText></a>
        <a className={styles.mobileLink} href="/enquire"><FlipText>Enquiry</FlipText></a>
      </nav>
      <div className={styles.quick}>
        <button onClick={() => open({ kind: 'enquire' })}><FlipText>Enquiry</FlipText></button>
        <button data-btn className={sharedStyles.btn} onClick={() => open({ kind: 'booking' })}><FlipText>Booking</FlipText> <ArrowUpRight /></button>
      </div>
      <button ref={headerToggle} className={styles.burger} aria-controls="nav" aria-expanded={menu} aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
    </header>
    <main id="main" inert={menu}>
      {home ? <>
        <Hero />
        <Entrances open={open} />
        <Facts />
        <Spaces roof={roof} setRoof={setRoof} open={open} refresh={refresh} paint={paint} />
        <Gardens />
        <Occasions open={open} />
        <Dining open={open} />
        <Amenities />
        <Gallery />
        <Location open={open} />
        <Questions open={open} />
        <Invitation open={open} />
      </> : <>
        <Details path={path} open={open} />
        <div data-wrap className={clsx(sharedStyles.wrap, tourStyles.innerActions, tourStyles.invitation)}><Actions open={open} areaId={detail && 'areaId' in detail ? detail.areaId : undefined} /></div>
      </>}
    </main>
    <Footer home={home} open={open} />
    {selection && <RequestForm selection={selection} close={close} source={path} />}
  </div>
}
