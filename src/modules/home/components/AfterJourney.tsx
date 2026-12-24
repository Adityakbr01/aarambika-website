import type { RefObject } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowUpRight, CalendarDays, Car, MapPin, MessageCircle } from 'lucide-react'
import { APPROACHES, SITE, VISIT_MESSAGE } from '../../../shared/content/site'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { GalleryGrid } from '../../gallery'
import { FaqAccordion } from '../../faq'

interface AfterJourneyProps {
  afterRef: RefObject<HTMLDivElement | null>
}

/**
 * The readable content after the scroll journey: gallery, location, venue preview, FAQ and the
 * closing invitation. Works with WebGL disabled; the canvas pauses when this block enters view.
 */
export function AfterJourney({ afterRef }: AfterJourneyProps) {
  const navigate = useNavigate()

  const requestVisit = () => {
    navigate('/enquire', { state: { message: VISIT_MESSAGE, source: 'home-preview' } })
  }

  const requestDirections = (name: string) => {
    navigate('/enquire', {
      state: {
        message: `I’d like the verified pin and directions for the ${name} approach.`,
        source: 'home-location',
      },
    })
  }

  return (
    <div id="after-journey" ref={afterRef} className="after-journey">
      <section id="gallery" className="section section--forest after-gallery">
        <div className="container">
          <Reveal className="section__head section__head--split">
            <div className="section__head-main">
              <p className="eyebrow eyebrow--light">Gallery</p>
              <h2 className="section__title section__title--light">
                A glimpse of the <em>atmosphere.</em>
              </h2>
            </div>
            <div className="section__aside">
              <p className="section__lead section__lead--light">
                Concept visuals of the hall, the arrival gate, the gardens and the dining pavilion —
                the design direction for Aarambika, before final photography arrives.
              </p>
              <Link to="/gallery" className="btn btn--outline-light btn--sm">
                Open the full gallery
                <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <GalleryGrid limit={6} />
          </Reveal>
        </div>
      </section>

      <section id="location" className="section section--ivory after-location">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">Location</p>
            <h2 className="section__title">
              Two approaches. <em>One arrival.</em>
            </h2>
            <p className="section__lead">
              Aarambika is in {SITE.location}. Our team shares the verified pin and driving
              directions for your chosen entrance after you enquire — we don’t publish an unverified
              location.
            </p>
          </Reveal>

          <div className="approach-grid">
            {APPROACHES.map((item, index) => (
              <Reveal key={item.id} delay={index * 110} className="approach-card">
                <p className="approach-card__label">{item.label}</p>
                <h3 className="approach-card__name">{item.name}</h3>
                <p className="approach-card__text">{item.description}</p>
                <button type="button" className="text-link" onClick={() => requestDirections(item.name)}>
                  Request directions
                  <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </Reveal>
            ))}
          </div>

          <Reveal className="after-location__notes" delay={160}>
            <div className="location-note">
              <span className="location-note__icon" aria-hidden="true">
                <MapPin size={18} strokeWidth={1.5} />
              </span>
              <div>
                <p className="location-note__title">Exact directions</p>
                <p className="location-note__text">
                  Shared by our team after you enquire, so every guest arrives by the right gate.
                </p>
              </div>
            </div>
            <div className="location-note">
              <span className="location-note__icon" aria-hidden="true">
                <Car size={18} strokeWidth={1.5} />
              </span>
              <div>
                <p className="location-note__title">Parking for 100 cars</p>
                <p className="location-note__text">
                  Parking is part of the venue, with arrival guidance for your chosen entrance.
                </p>
              </div>
            </div>
            <Link to="/contact" className="text-link after-location__link">
              All contact options
              <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="after-preview" aria-label="Visit Aarambika">
        <div className="after-preview__media" aria-hidden="true">
          <img src="/images/flower-well.jpg" alt="" loading="lazy" decoding="async" />
        </div>
        <div className="after-preview__scrim" aria-hidden="true" />
        <div className="container after-preview__inner">
          <Reveal className="after-preview__copy">
            <p className="eyebrow eyebrow--light">A venue preview</p>
            <h2 className="section__title section__title--light">
              Prefer to see it <em>before you decide?</em>
            </h2>
            <p className="section__lead section__lead--light">
              Visits are arranged by prior appointment so our team can walk you through the hall,
              the rooftop garden and the dining pavilion at your pace.
            </p>
            <div className="after-preview__actions">
              <button type="button" className="btn btn--champagne" onClick={requestVisit}>
                <MessageCircle size={17} strokeWidth={1.5} aria-hidden="true" />
                Request a visit
              </button>
              <Link to="/booking" state={{ source: 'home-preview' }} className="btn btn--outline-light">
                <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
                Start a booking request
              </Link>
            </div>
            <p className="after-preview__tag">Concept visual · The Flower Well</p>
          </Reveal>
        </div>
      </section>

      <section id="faq" className="section section--ivory after-faq">
        <div className="container after-faq__grid">
          <Reveal className="after-faq__intro">
            <p className="eyebrow">Questions</p>
            <h2 className="section__title">
              Things people <em>often ask.</em>
            </h2>
            <p className="section__lead">
              A few practical answers about capacity, dining, parking and visits. For anything else,
              send your question across and our team will call you back.
            </p>
            <Link to="/faq" className="text-link">
              See all questions
              <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
            </Link>
          </Reveal>
          <Reveal className="after-faq__list" delay={120}>
            <FaqAccordion
              onAsk={(question) =>
                navigate('/enquire', {
                  state: { message: `About “${question}” — I’d like to know more.`, source: 'home-faq' },
                })
              }
              onBook={() => navigate('/booking', { state: { source: 'home-faq' } })}
            />
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="Your turn"
        title={
          <>
            Your celebration begins <em>with a hello.</em>
          </>
        }
        text="Tell us your preferred date or the occasion you have in mind. Our team will call you to check your date, talk through the spaces and help you plan the day."
        image="/images/hall-elevation.jpg"
        primaryState={{ source: 'home-cta' }}
        secondaryState={{ message: VISIT_MESSAGE, source: 'home-cta' }}
        note="Submitting a request does not block a date. Directions are shared after you enquire."
      />
    </div>
  )
}
