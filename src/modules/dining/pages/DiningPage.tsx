import { Link } from 'react-router'
import { ArrowUpRight, CalendarDays } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

const DINING_POINTS = [
  {
    n: '01',
    title: 'An enclosed vegetarian kitchen',
    text: 'Dining is planned around an enclosed vegetarian kitchen. Share the menu you have in mind when you enquire and our team will discuss the options with you.',
  },
  {
    n: '02',
    title: 'Main Dining, included with the hall',
    text: 'The Main Dining Area is included automatically when you request the Grand Convention Hall, keeping meals close to the celebration.',
  },
  {
    n: '03',
    title: 'Rooftop Dining, beneath the sky',
    text: 'Rooftop Dining is its own area and is requested separately from the Rooftop Garden Event Space, so you can shape the evening the way you imagine it.',
  },
  {
    n: '04',
    title: 'Capacities, confirmed with your proposal',
    text: 'Dining capacities are being finalised with our team and are shared with your proposal. The hall is planned for up to 400 guests, including dining — a single combined figure.',
  },
]

export function DiningPage() {
  usePageMeta(
    'Dining',
    'Dining at Aarambika is planned around an enclosed vegetarian kitchen, with Main Dining included with hall requests and a rooftop dining area beneath the sky.',
  )

  return (
    <>
      <PageHero
        eyebrow="Dining"
        title={
          <>
            A table set <em>from day into dusk.</em>
          </>
        }
        intro="A thatched dining pavilion, a living edge of greenery and a counter that glows as the light softens — imagined for shared meals that linger a little longer."
        image="/images/dining-day.jpg"
        imageAlt="Concept render of a thatched dining pavilion in daylight with a buffet counter and planted terrace edge"
        focus="50% 52%"
      />

      <section className="section section--ivory dining-page">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">The dining pavilion</p>
            <h2 className="section__title">
              Daylight, then <em>warm evening light.</em>
            </h2>
            <p className="section__lead">
              The same pavilion takes on two moods: bright and planted by day, intimate and glowing
              at dusk. Scroll the home journey to watch it change, or see both concept visuals
              below.
            </p>
          </Reveal>

          <div className="duo-media">
            <Reveal className="duo-media__item">
              <figure className="media-frame">
                <img
                  src="/images/dining-day.jpg"
                  alt="Concept render of a thatched dining pavilion in daylight with a buffet counter and planted terrace edge"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>
                  <span className="concept-tag">Concept visual</span>
                  By day — the dining pavilion and its planted terrace edge.
                </figcaption>
              </figure>
            </Reveal>
            <Reveal className="duo-media__item" delay={120}>
              <figure className="media-frame">
                <img
                  src="/images/dining-dusk.jpg"
                  alt="The thatched dining pavilion at dusk with warm counter lighting and string lights"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>
                  <span className="concept-tag">Concept visual</span>
                  At dusk — warm counter lighting and string lights.
                </figcaption>
              </figure>
            </Reveal>
          </div>

          <ol className="dining-points">
            {DINING_POINTS.map((point, index) => (
              <Reveal key={point.n} delay={(index % 2) * 90} className="dining-point">
                <span className="dining-point__n">{point.n}</span>
                <h3 className="dining-point__title">{point.title}</h3>
                <p className="dining-point__text">{point.text}</p>
              </Reveal>
            ))}
          </ol>

          <Reveal className="dining-cta">
            <div>
              <p className="eyebrow">Hungry for details?</p>
              <h2 className="section__title section__title--sm">
                Tell us what you’d like <em>on the table.</em>
              </h2>
              <p className="section__lead">
                Menu options and dining arrangements are discussed with our team when you enquire.
              </p>
            </div>
            <div className="dining-cta__actions">
              <Link to="/booking" state={{ source: 'dining-page' }} className="btn btn--forest">
                <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
                Start a booking request
              </Link>
              <Link
                to="/enquire"
                state={{
                  message: 'I’d like to talk about dining options at Aarambika.',
                  source: 'dining-page',
                }}
                className="btn btn--ghost"
              >
                Ask about menus
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="See the pavilion"
        title={
          <>
            Come taste the <em>atmosphere.</em>
          </>
        }
        text="Join us for a venue preview by appointment, or send a booking request and our team will call you to check your date."
        image="/images/dining-dusk.jpg"
        secondaryState={{ message: 'I’d like to arrange a visit to Aarambika.', source: 'dining-cta' }}
      />
    </>
  )
}
