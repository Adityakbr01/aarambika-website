import { Link } from 'react-router'
import { ArrowUpRight, Bath, Car, DoorOpen, Leaf } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { FACILITIES, SITE, VISIT_MESSAGE } from '../../../shared/content/site'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

const FACILITY_ICONS = {
  car: Car,
  door: DoorOpen,
  restroom: Bath,
  pergola: Leaf,
} as const

const ARRIVAL_NOTES = [
  {
    title: 'Parking for 100 cars',
    text: 'Parking is part of the venue. Arrival guidance for your chosen entrance — 80 Feet Road or Lake & Temple View — is shared by our team after you enquire.',
  },
  {
    title: 'Getting ready in comfort',
    text: 'Two private green rooms with attached restrooms give the couple, families and performers a calm place to prepare, alongside common restrooms for guests.',
  },
  {
    title: 'An intimate garden corner',
    text: 'The Pergola / Gazebo seating area is imagined for up to 15 guests — a quiet ceremony, a mehendi corner or family portraits away from the main gathering.',
  },
]

export function AmenitiesPage() {
  usePageMeta(
    'Guest facilities',
    'Guest facilities at Aarambika: parking for 100 cars, two private green rooms, common restrooms and a pergola seating area for up to 15 guests.',
  )

  return (
    <>
      <PageHero
        eyebrow="Guest facilities"
        title={
          <>
            Everything guests need, <em>quietly in place.</em>
          </>
        }
        intro="Parking, preparation rooms, restrooms and an intimate pergola corner — the practical details that let guests relax into the celebration."
        image="/images/buddha-fountain.jpg"
        imageAlt="Serene stone Buddha head with water cascading over it into a pebble-lined pond"
        focus="50% 45%"
      />

      <section className="section section--ivory amenities-page">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">For your guests</p>
            <h2 className="section__title">
              Comfort, <em>considered in advance.</em>
            </h2>
            <p className="section__lead">
              These are the facilities planned for the venue. If you have a specific requirement for
              your celebration, tell us when you enquire and our team will help.
            </p>
          </Reveal>

          <div className="amenity-grid">
            {FACILITIES.map((facility, index) => {
              const Icon = FACILITY_ICONS[facility.icon]
              return (
                <Reveal key={facility.id} delay={(index % 2) * 100} className="amenity-card">
                  <div className="amenity-card__top">
                    <span className="amenity-card__icon" aria-hidden="true">
                      <Icon size={24} strokeWidth={1.25} />
                    </span>
                    <span className="amenity-card__summary">{facility.summary}</span>
                  </div>
                  <h3 className="amenity-card__title">{facility.name}</h3>
                  <p className="amenity-card__text">{facility.detail}</p>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <section className="section section--forest amenities-arrival">
        <div className="container">
          <Reveal className="section__head section__head--split">
            <div className="section__head-main">
              <p className="eyebrow eyebrow--light">Arrival &amp; comfort</p>
              <h2 className="section__title section__title--light">
                A calm arrival, <em>from gate to green room.</em>
              </h2>
            </div>
            <div className="section__aside">
              <p className="section__lead section__lead--light">
                Aarambika is in {SITE.location}. Verified directions and pins for both approaches are
                shared by our team after you enquire, so your guests arrive with ease.
              </p>
            </div>
          </Reveal>

          <div className="feature-grid">
            {ARRIVAL_NOTES.map((note, index) => (
              <Reveal key={note.title} delay={index * 100} className="feature-card feature-card--plain">
                <h3 className="feature-card__title">{note.title}</h3>
                <p className="feature-card__text">{note.text}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="amenities-arrival__actions" delay={140}>
            <Link
              to="/enquire"
              state={{ message: VISIT_MESSAGE, source: 'amenities' }}
              className="btn btn--champagne"
            >
              Request a visit
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link to="/contact" className="btn btn--outline-light">
              Contact options
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="Plan with confidence"
        title={
          <>
            Questions about <em>your guests?</em>
          </>
        }
        text="Tell us what your celebration needs and our team will help you plan the practical details, from arrival to seating."
        image="/images/temple-fountain.jpg"
        secondaryState={{ message: VISIT_MESSAGE, source: 'amenities-cta' }}
      />
    </>
  )
}
