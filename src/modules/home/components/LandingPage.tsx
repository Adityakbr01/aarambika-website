import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Menu,
  Minus,
  Move3d,
  Plus,
  X,
} from 'lucide-react'
import { AREAS, EVENTS, FAQS, GALLERY_CATEGORIES, GALLERY_ITEMS, SITE_META } from '../../../constant/site'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'
import { getLenis } from '../../../hooks/useSmoothScroll'
import { gsap, ScrollTrigger, useGSAP } from '../../../lib/gsap'
import { BrandMark, EstateSeal } from '../../../components/BrandMark'

type FormMode = 'booking' | 'enquiry' | null
type SpaceId = 'hall' | 'roof'
const CURRENT_YEAR = new Date().getFullYear()

const SPACE_VIEWS: Record<SpaceId, { label: string; title: string; image: string; body: string; note: string }> = {
  hall: {
    label: '01 / Grand Hall',
    title: 'A room that holds the whole feeling.',
    image: '/images/hall-interior.jpg',
    body: 'A vaulted 30-foot timber ceiling, arched windows and a calm garden outlook give every gathering a sense of arrival.',
    note: 'Up to 400 guests including dining, subject to confirmation.',
  },
  roof: {
    label: '02 / Rooftop Garden',
    title: 'Open sky. Slow evenings.',
    image: '/images/rooftop-garden.jpg',
    body: 'A garden-side terrace for ceremonies, cocktails and the kind of conversations that linger after sunset.',
    note: 'Seating and dining arrangements are shared in your proposal.',
  },
}

function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const arrivalRef = useRef<HTMLElement>(null)
  const venueRef = useRef<HTMLElement>(null)
  const spacesRef = useRef<HTMLElement>(null)
  const celebrationsRef = useRef<HTMLElement>(null)
  const diningRef = useRef<HTMLElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const { reducedMotion, isMobile } = useMotionPrefs()
  const [menuOpen, setMenuOpen] = useState(false)
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [submitted, setSubmitted] = useState(false)
  const [activeSpace, setActiveSpace] = useState<SpaceId>('hall')
  const [activeEntrance, setActiveEntrance] = useState<'road' | 'lake'>('road')
  const [galleryCategory, setGalleryCategory] = useState<(typeof GALLERY_CATEGORIES)[number]>('All')
  const [selectedGallery, setSelectedGallery] = useState<number | null>(null)
  const [openFaq, setOpenFaq] = useState<string | null>(null)
  const [enquiryMessage, setEnquiryMessage] = useState('')
  const [selectedAreas, setSelectedAreas] = useState<string[]>(['grand-hall'])

  const openForm = (mode: Exclude<FormMode, null>, message = '') => {
    setFormMode(mode)
    setSubmitted(false)
    if (mode === 'enquiry') setEnquiryMessage(message)
    setMenuOpen(false)
  }

  const closeForm = () => {
    setFormMode(null)
    setSubmitted(false)
  }

  const scrollToSection = (id: string) => {
    const target = document.querySelector(id)
    const lenis = getLenis()
    const headerOffset = window.matchMedia('(max-width: 820px)').matches ? 66 : 105
    if (target && lenis && !reducedMotion) {
      lenis.scrollTo(target, { duration: 1.05, offset: -headerOffset, lock: true, force: true })
    } else if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - headerOffset
      window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' })
    }
    setMenuOpen(false)
  }

  useEffect(() => {
    document.documentElement.classList.toggle('is-modal-open', Boolean(formMode))
    return () => document.documentElement.classList.remove('is-modal-open')
  }, [formMode])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (selectedGallery !== null) setSelectedGallery(null)
      else if (formMode) closeForm()
      else setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [formMode, selectedGallery])

  useGSAP(
    () => {
      if (reducedMotion) return
      const root = rootRef.current
      if (!root) return
      const select = (selector: string) => root.querySelectorAll(selector)

      if (heroRef.current) {
        const heroTl = gsap.timeline({
          scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 1, invalidateOnRefresh: true },
        })
        heroTl
          .to(select('.hero__sunrise'), { scale: 1.13, yPercent: 7, ease: 'none' }, 0)
          .to(select('.hero__overview'), { scale: 1.18, yPercent: -10, ease: 'none' }, 0)
          .to(select('.hero__title, .hero__copy, .hero__actions'), { yPercent: -38, ease: 'none' }, 0.24)
          .to(select('.hero__gate'), { scale: 1.08, yPercent: -4, ease: 'none' }, 0.48)
      }

      const scene = (section: HTMLElement | null, image: string, copy: string) => {
        if (!section) return
        gsap.fromTo(select(`${image} img`), { scale: 1.08, yPercent: 5 }, { scale: 1, yPercent: -3, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.8, invalidateOnRefresh: true } })
        gsap.fromTo(select(`${copy} .reveal-line`), { y: 18 }, { y: 0, stagger: 0.08, ease: 'power2.out', immediateRender: false, scrollTrigger: { trigger: section, start: 'top 72%', end: 'top 42%', scrub: 0.65, invalidateOnRefresh: true } })
        gsap.to(select(`${copy}`), { y: -20, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.8, invalidateOnRefresh: true } })
      }

      scene(arrivalRef.current, '.arrival__image', '.arrival__copy')
      scene(venueRef.current, '.venue__image', '.venue__copy')
      scene(diningRef.current, '.dining__image', '.dining__copy')

      if (diningRef.current) {
        const lightChange = gsap.timeline({
          scrollTrigger: { trigger: diningRef.current, start: 'top top', end: 'bottom top', scrub: 1, invalidateOnRefresh: true },
        })
        lightChange.fromTo(select('.dining-image--dusk'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none' }, 0.5)
      }

      if (spacesRef.current && !isMobile) {
        // Keep this section in normal document flow. Pinning the whole room made
        // the header overlap the content and left a large empty tail on shorter
        // viewports. The room still gets a scroll-linked 3D detail without
        // changing the section's measured height.
        gsap.to(select('.space-stage__orb'), {
          rotation: 360,
          ease: 'none',
          scrollTrigger: {
            trigger: spacesRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85,
            invalidateOnRefresh: true,
          },
        })
      }

      if (celebrationsRef.current && !isMobile) {
        const track = celebrationsRef.current.querySelector('.celebration-track') as HTMLElement | null
        if (track) {
          gsap.to(track, {
            x: () => -(track.scrollWidth - window.innerWidth + 96),
            ease: 'none',
            scrollTrigger: {
              trigger: celebrationsRef.current,
              start: 'top top',
               end: () => `+=${Math.max(track.scrollWidth - window.innerWidth + 96, window.innerHeight * 0.9)}`,
              pin: true,
              scrub: 1,
              invalidateOnRefresh: true,
            },
          })
        }
      }

      gsap.utils.toArray<HTMLElement>('.reveal-on-scroll', root).forEach((element) => {
        gsap.from(element, { y: 24, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 86%', once: true } })
      })

      if (footerRef.current) {
        const footerCard = footerRef.current.querySelector('.site-footer__card')
        if (footerCard) {
          gsap.fromTo(footerCard, { y: 96, scale: 0.96, transformOrigin: '50% 100%' }, { y: 0, scale: 1, ease: 'power3.out', immediateRender: false, scrollTrigger: { trigger: footerRef.current, start: 'top bottom', end: 'top 58%', scrub: 0.7, invalidateOnRefresh: true } })
        }
      }
      ScrollTrigger.refresh()
    },
    { scope: rootRef, dependencies: [reducedMotion, isMobile], revertOnUpdate: true },
  )

  const visibleGallery = GALLERY_ITEMS.filter((item) => galleryCategory === 'All' || item.category === galleryCategory)
  const currentSpace = SPACE_VIEWS[activeSpace]

  return (
    <div ref={rootRef} className={`journey ${reducedMotion ? 'journey--reduced' : ''}`}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div className="site-announcement"><span>Planning a celebration? Ask about a venue preview.</span><button type="button" onClick={() => openForm('enquiry', SITE_META.announcementPrefill)}>Request a visit <ArrowRight size={13} /></button></div>
      <header className="site-header">
        <button className="site-header__brand" type="button" onClick={() => scrollToSection('#top')} aria-label="Aarambika home"><BrandMark /></button>
        <nav className="site-header__nav" aria-label="Primary navigation">
          {([['Spaces', '#spaces'], ['Celebrations', '#celebrations'], ['Dining', '#dining'], ['Gallery', '#gallery'], ['Location', '#location']] as const).map(([label, href]) => <a key={href} href={href} onClick={(event) => { event.preventDefault(); scrollToSection(href) }}>{label}</a>)}
        </nav>
        <div className="site-header__actions"><button type="button" className="header-link" onClick={() => openForm('enquiry')}>Enquiry</button><button type="button" className="button button--gold button--small" onClick={() => openForm('booking')}>Book the venue <ArrowRight size={15} /></button></div>
        <button type="button" className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        {menuOpen && <div className="mobile-menu">{([['Spaces', '#spaces'], ['Celebrations', '#celebrations'], ['Dining', '#dining'], ['Gallery', '#gallery'], ['Location', '#location']] as const).map(([label, href]) => <a key={href} href={href} onClick={(event) => { event.preventDefault(); scrollToSection(href) }}>{label} <ArrowDownRight size={16} /></a>)}<div className="mobile-menu__actions"><button type="button" className="button button--outline-light" onClick={() => openForm('enquiry')}>Enquiry</button><button type="button" className="button button--gold" onClick={() => openForm('booking')}>Book the venue</button></div></div>}
      </header>

      <main id="main-content" tabIndex={-1}>
        <section ref={heroRef} id="top" className="journey-hero" aria-label="Aarambika arrival">
            <div className="journey-hero__sticky">
            <div className="hero__sunrise hero__layer"><img src="/images/hero-sunrise.jpg" alt="Aarambika convention hall at sunrise" /></div>
            <div className="hero__overview hero__layer"><img src="/images/site-overview.jpg" alt="Aerial view of Aarambika and its garden courts" /></div>
            <div className="hero__gate hero__layer"><img src="/images/arrival-gate.jpg" alt="Balinese-inspired carved timber entrance" /></div>
            <div className="hero__veil" aria-hidden="true" /><div className="hero__grid" aria-hidden="true" />
            <div className="hero__content container"><p className="hero__eyebrow"><span className="eyebrow-dot" /> Bengaluru / Karnataka <span>01 — 09</span></p><h1 className="hero__title">Nature makes<br /><em>the occasion.</em></h1><p className="hero__copy">A Bali-inspired convention hall and rooftop garden designed for the moments your people will remember.</p><div className="hero__actions"><button type="button" className="button button--gold" onClick={() => openForm('booking')}>Plan your celebration <ArrowRight size={16} /></button><button type="button" className="button button--ghost-light" onClick={() => openForm('enquiry', SITE_META.announcementPrefill)}>Request a visit <ArrowDownRight size={16} /></button></div></div>
            <div className="hero__property-card" aria-label="Aarambika venue preview"><div className="hero__property-card-image hero__property-card-image--provided"><img src="/images/provided-terracotta-weaver.jpg" alt="Supplied architectural reference showing a warm timber and terracotta pavilion" /></div><div className="hero__property-card-copy"><span>Supplied reference / materiality study</span><strong>One property.<br />Many ways to gather.</strong><button type="button" onClick={() => scrollToSection('#spaces')}>Explore the spaces <ArrowRight size={13} /></button></div></div>
            <EstateSeal className="hero__seal" /><p className="hero__coordinates">13° 03′ N<br />77° 35′ E</p><div className="hero__scroll-cue"><span>Scroll to enter</span><span className="scroll-line" /></div><p className="hero__concept-tag">Concept visual / sunrise facade</p>
          </div>
        </section>

        <section ref={arrivalRef} id="entrances" className="arrival scene-section scene-section--dark"><div className="arrival__stage scene-stage"><div className="arrival__image scene-image"><img key={activeEntrance} src={activeEntrance === 'road' ? '/images/arrival-gate.jpg' : '/images/garden-sanctuary.jpg'} alt={activeEntrance === 'road' ? 'The carved teak arrival gate framed by tropical planting' : 'The garden-side arrival path beside the water sanctuary'} /></div><div className="scene-overlay" /><div className="arrival__copy container scene-copy"><p className="eyebrow eyebrow--light reveal-line"><span className="eyebrow-dot" /> The first threshold</p><h2 className="reveal-line">Two entrances.<br /><em>One warm welcome.</em></h2><p className="reveal-line">Step through carved timber, stone and filtered garden light. Aarambika begins before the first glass is raised.</p><div className="arrival__routes reveal-line"><button type="button" className={`route-chip ${activeEntrance === 'road' ? 'route-chip--active' : ''}`} onClick={() => setActiveEntrance('road')}>80 Feet Road <span>Primary approach</span></button><button type="button" className={`route-chip ${activeEntrance === 'lake' ? 'route-chip--active' : ''}`} onClick={() => setActiveEntrance('lake')}>Lake &amp; Temple View <span>Garden-side threshold</span></button></div></div><p className="scene-index">02 / 09</p></div></section>

        <section ref={venueRef} id="venue" className="venue scene-section"><div className="venue__stage scene-stage container"><div className="venue__image scene-image"><img src="/images/hall-interior.jpg" alt="Grand Convention Hall interior with vaulted timber ceiling" /><span className="image-note">Concept visual / interior study</span></div><div className="venue__copy scene-copy"><p className="eyebrow reveal-line"><span className="eyebrow-dot" /> The room within</p><h2 className="reveal-line">A little more<br /><em>room to feel.</em></h2><p className="reveal-line">From a soaring timber ceiling to garden-facing arches, the hall is composed to keep the occasion at the centre of the room.</p><div className="fact-list reveal-line"><div><strong>30 ft</strong><span>vaulted timber ceiling</span></div><div><strong>02</strong><span>private green rooms</span></div><div><strong>400</strong><span>guests including dining*</span></div></div><p className="fine-print reveal-line">*Combined figure, subject to confirmation.</p></div><p className="scene-index">03 / 09</p></div></section>

        <section ref={spacesRef} id="spaces" className="spaces scene-section scene-section--forest"><div className="spaces__inner container"><div className="spaces__copy"><p className="eyebrow eyebrow--light"><span className="eyebrow-dot" /> Explore the property</p><h2>Choose the<br /><em>kind of day.</em></h2><p>{currentSpace.body}</p><div className="space-switcher" role="tablist" aria-label="Explore Aarambika spaces">{(Object.keys(SPACE_VIEWS) as SpaceId[]).map((id) => <button key={id} type="button" role="tab" aria-selected={activeSpace === id} className={activeSpace === id ? 'is-active' : ''} onClick={() => setActiveSpace(id)}><span>{SPACE_VIEWS[id].label}</span><ArrowRight size={16} /></button>)}</div><button type="button" className="text-button" onClick={() => openForm('enquiry', `I would like to know more about the ${currentSpace.title.toLowerCase()}`)}>Ask about this space <ArrowRight size={15} /></button></div><div className="space-stage-wrap"><div className="space-stage" key={activeSpace}><img src={currentSpace.image} alt={currentSpace.title} className="space-stage__image" /><div className="space-stage__shade" /><div className="space-stage__meta"><span>{currentSpace.label}</span><span>Concept visual</span></div><div className="space-stage__caption"><p>{currentSpace.title}</p><span>{currentSpace.note}</span></div><span className="space-stage__orb" aria-hidden="true" /></div><div className="space-stage-wrap__edge"><Move3d size={14} /> scroll / move through</div></div></div><p className="scene-index scene-index--light">04 / 09</p></section>

        <section ref={celebrationsRef} id="celebrations" className="celebrations scene-section scene-section--sand"><div className="celebrations__intro container"><div><p className="eyebrow"><span className="eyebrow-dot" /> The reason to gather</p><h2>What brings<br /><em>you together?</em></h2></div><p>Scroll through a few ways to make the property yours. Every plan begins with a conversation.</p></div><div className="celebration-track">{EVENTS.slice(0, 5).map((event, index) => <article className="celebration-card" key={event.id}><div className="celebration-card__image"><img src={event.image} alt={event.imageAlt} /><span>0{index + 1}</span></div><div className="celebration-card__content"><p className="eyebrow">{event.dateMode === 'multi' ? 'A two-day story' : 'A single-day story'}</p><h3>{event.label}</h3><p>{event.blurb}</p><button type="button" className="text-button" onClick={() => openForm('booking')}>Plan this event <ArrowRight size={15} /></button></div></article>)}</div><div className="celebrations__hint container"><ChevronLeft size={15} /> Keep scrolling <ChevronRight size={15} /></div><p className="scene-index">05 / 09</p></section>

        <section ref={diningRef} id="dining" className="dining scene-section scene-section--dark"><div className="dining__stage scene-stage"><div className="dining__image scene-image"><img src="/images/dining-day.jpg" alt="Open-air dining pavilion in daylight" className="dining-image--day" /><img src="/images/dining-dusk.jpg" alt="Open-air dining pavilion at dusk" className="dining-image--dusk" /></div><div className="scene-overlay scene-overlay--warm" /><div className="dining__copy container scene-copy"><p className="eyebrow eyebrow--light reveal-line"><span className="eyebrow-dot" /> When the light changes</p><h2 className="reveal-line">Gather around<br /><em>the table.</em></h2><p className="reveal-line">An open-air dining edge and enclosed vegetarian kitchen let the pace move naturally from ceremony to conversation.</p><div className="dining__actions reveal-line"><button type="button" className="button button--gold" onClick={() => openForm('enquiry', 'I would like to ask about catering at Aarambika.')}>Ask about catering <ArrowRight size={15} /></button><span><Clock3 size={15} /> daylight into dusk</span></div></div><p className="scene-index">06 / 09</p></div></section>

        <section id="gallery" className="gallery section-shell"><div className="container"><div className="section-heading section-heading--split reveal-on-scroll"><div><p className="eyebrow"><span className="eyebrow-dot" /> A closer look</p><h2>The details stay<br /><em>with you.</em></h2></div><p>From the arrival gate to the last lantern after dinner, explore the texture of the place at your own pace.</p></div><div className="gallery-tabs" role="tablist" aria-label="Gallery categories">{GALLERY_CATEGORIES.map((category) => <button key={category} type="button" className={galleryCategory === category ? 'is-active' : ''} onClick={() => setGalleryCategory(category)}>{category}</button>)}</div><div className="gallery-grid">{visibleGallery.slice(0, 8).map((item, index) => <button type="button" className={`gallery-tile gallery-tile--${(index % 5) + 1}`} key={item.id} onClick={() => setSelectedGallery(GALLERY_ITEMS.findIndex((galleryItem) => galleryItem.id === item.id))} aria-label={`Open ${item.title}`}><img src={item.src} alt={item.alt} /><span><small>{item.category}</small><strong>{item.title}</strong></span></button>)}</div><div className="gallery__footer"><p>Every image is a concept visual until the approved photography set is supplied.</p><button type="button" className="text-button" onClick={() => scrollToSection('#location')}>Continue to location <ArrowRight size={15} /></button></div></div><p className="scene-index">07 / 09</p></section>

        <section id="location" className="location section-shell section-shell--forest"><div className="container location__layout"><div className="location__copy reveal-on-scroll"><p className="eyebrow eyebrow--light"><span className="eyebrow-dot" /> Find your way here</p><h2><span>A garden pause</span><br /><em>in Bengaluru.</em></h2><p>Aarambika is conceived as a calm, green threshold to the city — close enough for an easy arrival, quiet enough to feel like a departure.</p><div className="location__pin"><MapPin size={17} /><div><strong>Bengaluru, Karnataka</strong><span>Directions and verified entrance details shared personally by our team.</span></div></div><button type="button" className="button button--outline-light" onClick={() => openForm('enquiry', 'I would like directions and details for the Aarambika visit.')}>Request directions <ArrowRight size={15} /></button></div><div className="location__image reveal-on-scroll"><img src="/images/garden-sanctuary.jpg" alt="Garden sanctuary with stone water feature and tropical planting" /><span className="image-note image-note--dark">Concept visual / garden sanctuary</span></div></div><p className="scene-index scene-index--light">08 / 09</p></section>

        <section className="faq section-shell" id="faq"><div className="container faq__layout"><div className="section-heading reveal-on-scroll"><p className="eyebrow"><span className="eyebrow-dot" /> Before you visit</p><h2>The useful<br /><em>questions.</em></h2><p>Still deciding? Let us help you shape the day.</p></div><div className="faq__list">{FAQS.slice(0, 4).map((faq) => <div className={`faq-item ${openFaq === faq.id ? 'is-open' : ''}`} key={faq.id}><button type="button" onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)} aria-expanded={openFaq === faq.id}><span>{faq.question}</span>{openFaq === faq.id ? <Minus size={17} /> : <Plus size={17} />}</button>{openFaq === faq.id && <div className="faq-item__answer"><p>{faq.answer}</p><button type="button" className="text-button" onClick={() => openForm('enquiry', faq.question)}>Ask our team <ArrowRight size={15} /></button></div>}</div>)}</div></div></section>

        <section className="invitation scene-section scene-section--dark" id="invitation"><div className="invitation__stage scene-stage"><img src="/images/dining-dusk.jpg" alt="Aarambika dining pavilion glowing at dusk" /><div className="scene-overlay scene-overlay--deep" /><div className="invitation__copy container"><p className="eyebrow eyebrow--light"><span className="eyebrow-dot" /> The evening settles in</p><h2>Have a date<br /><em>in mind?</em></h2><p>Share your preferred date and our team will call to shape the next step with you.</p><div className="invitation__actions"><button type="button" className="button button--gold" onClick={() => openForm('booking')}>Start a booking <ArrowRight size={15} /></button><button type="button" className="button button--ghost-light" onClick={() => openForm('enquiry')}>Make an enquiry <ArrowDownRight size={15} /></button></div></div><p className="scene-index scene-index--light">09 / 09</p></div></section>
      </main>

      <footer ref={footerRef} className="site-footer"><div className="site-footer__card container"><div className="site-footer__top"><div className="site-footer__brand"><BrandMark /><p>Where nature celebrates<br /><em>with you.</em></p></div><div className="site-footer__note"><span className="eyebrow"><span className="eyebrow-dot" /> A living venue</span><p>Bring the people. We will help you shape the setting, the pace and the memory.</p></div><button type="button" className="back-to-top" onClick={() => scrollToSection('#top')}>Back to top <ArrowRight size={15} /></button></div><div className="site-footer__columns"><div><span className="site-footer__column-label">Explore</span><button type="button" onClick={() => scrollToSection('#spaces')}>Spaces <ArrowRight size={13} /></button><button type="button" onClick={() => scrollToSection('#celebrations')}>Celebrations <ArrowRight size={13} /></button><button type="button" onClick={() => scrollToSection('#gallery')}>Gallery <ArrowRight size={13} /></button></div><div><span className="site-footer__column-label">Plan</span><button type="button" onClick={() => openForm('booking')}>Book the venue <ArrowRight size={13} /></button><button type="button" onClick={() => openForm('enquiry')}>Make an enquiry <ArrowRight size={13} /></button><button type="button" onClick={() => openForm('enquiry', SITE_META.announcementPrefill)}>Request a visit <ArrowRight size={13} /></button></div><div><span className="site-footer__column-label">Find your way</span><button type="button" onClick={() => scrollToSection('#location')}>Bengaluru, Karnataka <ArrowRight size={13} /></button><button type="button" onClick={() => scrollToSection('#faq')}>Useful questions <ArrowRight size={13} /></button></div></div><div className="site-footer__wordmark" aria-hidden="true">Aarambika</div><div className="site-footer__bottom"><span>© {CURRENT_YEAR} Aarambika / Bengaluru, Karnataka</span><span>Concept experience / subject to approved details</span><a href="#faq" onClick={(event) => { event.preventDefault(); scrollToSection('#faq') }}>FAQ</a></div></div></footer>
      <div className="mobile-action-bar"><button type="button" onClick={() => openForm('enquiry')}>Enquiry</button><button type="button" onClick={() => openForm('booking')}>Book the venue <ArrowRight size={14} /></button></div>

      {selectedGallery !== null && GALLERY_ITEMS[selectedGallery] && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Gallery image viewer"><button type="button" className="lightbox__close" onClick={() => setSelectedGallery(null)} aria-label="Close gallery"><X size={20} /></button><img src={GALLERY_ITEMS[selectedGallery].src} alt={GALLERY_ITEMS[selectedGallery].alt} /><div className="lightbox__caption"><div><span>{GALLERY_ITEMS[selectedGallery].category}</span><strong>{GALLERY_ITEMS[selectedGallery].title}</strong><p>{GALLERY_ITEMS[selectedGallery].caption}</p></div><div className="lightbox__nav"><button type="button" onClick={() => setSelectedGallery((selectedGallery - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length)} aria-label="Previous image"><ChevronLeft size={18} /></button><span>{String(selectedGallery + 1).padStart(2, '0')} / {String(GALLERY_ITEMS.length).padStart(2, '0')}</span><button type="button" onClick={() => setSelectedGallery((selectedGallery + 1) % GALLERY_ITEMS.length)} aria-label="Next image"><ChevronRight size={18} /></button></div></div></div>}

      {formMode && <div className="form-modal" role="dialog" aria-modal="true" aria-label={formMode === 'booking' ? 'Booking request' : 'Enquiry form'}><button type="button" className="form-modal__close" onClick={closeForm} aria-label="Close form"><X size={20} /></button><div className="form-modal__visual"><img src={formMode === 'booking' ? '/images/hero-sunrise.jpg' : '/images/arrival-gate.jpg'} alt="Aarambika concept visual" /><div className="form-modal__visual-copy"><EstateSeal /><p>{formMode === 'booking' ? 'One beautiful day begins with one clear conversation.' : 'Tell us what you are imagining.'}</p></div></div><div className="form-modal__body"><div className="form-modal__heading"><p className="eyebrow"><span className="eyebrow-dot" /> {formMode === 'booking' ? 'Booking request' : 'Enquiry'}</p><h2>{formMode === 'booking' ? <>Let’s plan<br /><em>your beginning.</em></> : <>What can we<br /><em>help you shape?</em></>}</h2><p>{formMode === 'booking' ? 'Share the essentials. Our team will call to check your date and suggest the right spaces.' : 'Leave a note and our team will call you back personally.'}</p></div>{submitted ? <div className="form-success"><Check size={23} /><h3>{formMode === 'booking' ? 'Your request is with us.' : 'Thank you for reaching out.'}</h3><p>{formMode === 'booking' ? 'We received your request and will call to check your date.' : 'Our team will call you back to continue the conversation.'}</p><button type="button" className="button button--forest" onClick={closeForm}>Return to the journey <ArrowRight size={15} /></button></div> : formMode === 'booking' ? <BookingForm selectedAreas={selectedAreas} setSelectedAreas={setSelectedAreas} eventValue={EVENTS[0].label} onSubmit={() => setSubmitted(true)} /> : <EnquiryForm message={enquiryMessage} setMessage={setEnquiryMessage} onSubmit={() => setSubmitted(true)} />}</div></div>}
    </div>
  )
}

function BookingForm({ selectedAreas, setSelectedAreas, eventValue, onSubmit }: { selectedAreas: string[]; setSelectedAreas: (areas: string[]) => void; eventValue: string; onSubmit: () => void }) {
  const toggleArea = (id: string) => setSelectedAreas(selectedAreas.includes(id) ? selectedAreas.filter((area) => area !== id) : [...selectedAreas, id])
  return <form className="booking-form" onSubmit={(event) => { event.preventDefault(); onSubmit() }}><div className="form-grid"><label><span>Full name *</span><input required name="name" autoComplete="name" placeholder="Your name" /></label><label><span>Phone number *</span><input required name="phone" type="tel" autoComplete="tel" placeholder="+91" /></label><label><span>Email address</span><input name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label><label><span>Event type *</span><select required defaultValue={eventValue} name="event"><option>{eventValue}</option>{EVENTS.slice(1).map((event) => <option key={event.id}>{event.label}</option>)}</select></label><label><span>Preferred date *</span><input required name="date" type="date" /></label><label><span>Approximate guests *</span><input required name="guests" type="number" min="1" placeholder="150" /></label></div><fieldset><legend>Select all the spaces you would like for your event *</legend><div className="area-options">{AREAS.map((area) => <label className="area-option" key={area.id}><input type="checkbox" checked={selectedAreas.includes(area.id)} onChange={() => toggleArea(area.id)} /><span className="area-option__box"><Check size={13} /></span><span><strong>{area.name}</strong><small>{area.publicNote}</small></span></label>)}</div></fieldset><label><span>Anything else we should know?</span><textarea name="notes" rows={3} placeholder="Tell us a little about the day you have in mind." /></label><p className="form-note">Your date is subject to availability. Requests do not reserve or block a date automatically.</p><button type="submit" className="button button--forest button--block">Send booking request <ArrowRight size={15} /></button></form>
}

function EnquiryForm({ message, setMessage, onSubmit }: { message: string; setMessage: (message: string) => void; onSubmit: () => void }) {
  return <form className="booking-form" onSubmit={(event) => { event.preventDefault(); onSubmit() }}><label><span>Full name *</span><input required name="name" autoComplete="name" placeholder="Your name" /></label><label><span>Mobile number *</span><input required name="phone" type="tel" autoComplete="tel" placeholder="+91" /></label><label><span>Your message *</span><textarea required name="message" rows={6} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Can I visit the rooftop garden this Saturday?" /></label><p className="form-note">We only use these details to call you back about Aarambika.</p><button type="submit" className="button button--forest button--block">Send enquiry <ArrowRight size={15} /></button></form>
}

export default LandingPage
