import { Link } from 'react-router'
import { ArrowUpRight, CalendarDays, MessageCircle, PhoneCall } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { EVENTS, VISIT_MESSAGE } from '../../../shared/content/site'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

const STEPS = [
  {
    icon: CalendarDays,
    n: '01',
    title: 'Share your occasion',
    text: 'Pick the celebration closest to your plan and share a preferred date or range, plus an estimate of guests.',
  },
  {
    icon: PhoneCall,
    n: '02',
    title: 'We call to check your date',
    text: 'Our team checks availability for your date and understands the shape of your celebration before anything is confirmed.',
  },
  {
    icon: MessageCircle,
    n: '03',
    title: 'Plan the spaces together',
    text: 'Spaces, dining and flow are shaped with you — from the hall and Main Dining to the rooftop garden.',
  },
]

export function CelebrationsPage() {
  usePageMeta(
    'Celebrations',
    'Weddings, receptions, birthdays, engagements and corporate gatherings at Aarambika — a Bali-inspired convention hall and rooftop garden in Bengaluru.',
  )

  return (
    <>
      <PageHero
        eyebrow="Celebrations"
        title={
          <>
            Occasions with <em>room to breathe.</em>
          </>
        }
        intro="From a wedding ceremony to a milestone birthday or a team evening, Aarambika is imagined as a setting where the occasion feels unhurried and close to nature."
        image="/images/dining-dusk.jpg"
        imageAlt="Dining pavilion glowing with warm lights at dusk"
        focus="50% 50%"
      />

      <section className="section section--ivory celebrations-page">
        <div className="container">
          <Reveal className="section__head section__head--split">
            <div className="section__head-main">
              <p className="eyebrow">A starting point</p>
              <h2 className="section__title">
                What you can <em>celebrate here.</em>
              </h2>
            </div>
            <div className="section__aside">
              <p className="section__lead">
                These are the occasions we are planning for as the doors open. If yours isn’t
                listed, tell us about it — we’d love to hear what you have in mind.
              </p>
            </div>
          </Reveal>

          <div className="occasion-grid">
            {EVENTS.map((event, index) => (
              <Reveal key={event.id} delay={(index % 3) * 90} className="occasion-card">
                <div className="occasion-card__media">
                  <img src={event.image} alt={event.imageAlt} loading="lazy" decoding="async" />
                  <span className="concept-tag">Concept visual</span>
                  {event.dateMode === 'multi' && (
                    <span className="celebration-card__badge">Multi-day</span>
                  )}
                </div>
                <div className="occasion-card__body">
                  <div className="occasion-card__head">
                    <span className="occasion-card__n">{String(index + 1).padStart(2, '0')}</span>
                    <h3 className="occasion-card__title">{event.label}</h3>
                  </div>
                  <p className="occasion-card__text">{event.blurb}</p>
                  <Link
                    to="/booking"
                    state={{ eventTypeId: event.id, source: 'celebrations-page' }}
                    className="text-link"
                    aria-label={`Start a booking request for ${event.label}`}
                  >
                    Request a date
                    <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="celebrations-note">
            <p>
              Occasions and date options are confirmed with our team when you enquire. A multi-day
              celebration lets you choose both a start and an end date on the booking request.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section section--forest celebrations-steps">
        <div className="container">
          <Reveal className="section__head section__head--center">
            <p className="eyebrow eyebrow--light">How it comes together</p>
            <h2 className="section__title section__title--light">
              Three calm steps <em>to a date.</em>
            </h2>
          </Reveal>
          <div className="feature-grid">
            {STEPS.map((step, index) => {
              const Icon = step.icon
              return (
                <Reveal key={step.n} delay={index * 110} className="feature-card">
                  <span className="feature-card__top">
                    <span className="feature-card__icon" aria-hidden="true">
                      <Icon size={21} strokeWidth={1.3} />
                    </span>
                    <span className="feature-card__n">{step.n}</span>
                  </span>
                  <h3 className="feature-card__title">{step.title}</h3>
                  <p className="feature-card__text">{step.text}</p>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <CtaBand
        eyebrow="Your occasion"
        title={
          <>
            Tell us the date. <em>We’ll take it from there.</em>
          </>
        }
        text="Send a booking request for your preferred date or simply ask a question. Our team will call you to check your date and plan the details with you."
        image="/images/arrival-gate.jpg"
        primaryState={{ source: 'celebrations-cta' }}
        secondaryState={{ message: VISIT_MESSAGE, source: 'celebrations-cta' }}
      />
    </>
  )
}
