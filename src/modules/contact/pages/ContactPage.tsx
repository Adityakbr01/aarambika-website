import { Link } from 'react-router'
import { ArrowUpRight, CalendarDays, MapPin, MessageCircle, PhoneCall } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { SITE, VISIT_MESSAGE } from '../../../shared/content/site'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

export function ContactPage() {
  usePageMeta(
    'Contact',
    'Reach the Aarambika team through a booking request, an enquiry or a venue visit request. The venue is in Bengaluru, Karnataka.',
  )

  return (
    <>
      <PageHero
        eyebrow="Contact"
        tone="forest"
        size="compact"
        title={
          <>
            The easiest way <em>to reach us.</em>
          </>
        }
        intro="Our team speaks with every guest personally. Choose the route that fits — a booking request, a quick question or a venue visit."
      />

      <section className="section section--ivory contact-page">
        <div className="container">
          <div className="contact-grid">
            <Reveal className="contact-card">
              <span className="contact-card__icon" aria-hidden="true">
                <CalendarDays size={22} strokeWidth={1.3} />
              </span>
              <p className="eyebrow">Planning a celebration?</p>
              <h2 className="contact-card__title">
                Start a <em>booking request.</em>
              </h2>
              <p className="contact-card__text">
                Share your occasion, preferred date or dates, the spaces you have in mind and an
                estimate of guests. Our team calls you to check your date.
              </p>
              <Link to="/booking" state={{ source: 'contact-page' }} className="btn btn--forest">
                Booking request
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Reveal>

            <Reveal className="contact-card" delay={90}>
              <span className="contact-card__icon" aria-hidden="true">
                <MessageCircle size={22} strokeWidth={1.3} />
              </span>
              <p className="eyebrow">Just have a question?</p>
              <h2 className="contact-card__title">
                Send an <em>enquiry.</em>
              </h2>
              <p className="contact-card__text">
                Three short fields — your name, phone number and message. Our team will call you
                back. No dates are touched by an enquiry.
              </p>
              <Link to="/enquire" state={{ source: 'contact-page' }} className="btn btn--forest">
                Send an enquiry
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Reveal>

            <Reveal className="contact-card" delay={180}>
              <span className="contact-card__icon" aria-hidden="true">
                <MapPin size={22} strokeWidth={1.3} />
              </span>
              <p className="eyebrow">Would like to see it first?</p>
              <h2 className="contact-card__title">
                Request a <em>venue visit.</em>
              </h2>
              <p className="contact-card__text">
                Visits are arranged by prior appointment so our team can show you the hall, rooftop
                garden and dining pavilion. Send a visit request and we’ll call to find a time.
              </p>
              <Link
                to="/enquire"
                state={{ message: VISIT_MESSAGE, source: 'contact-visit' }}
                className="btn btn--forest"
              >
                Request a visit
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Reveal>
          </div>

          <Reveal className="contact-note" delay={120}>
            <div className="contact-note__icon" aria-hidden="true">
              <PhoneCall size={19} strokeWidth={1.4} />
            </div>
            <div className="contact-note__body">
              <h2 className="contact-note__title">How we get in touch</h2>
              <p>
                We don’t publish a public phone number or email address yet. Requests sent through
                the booking and enquiry forms reach our team directly, and we call you back on the
                number you share. Your details are used only to respond to your request — never
                placed in a web address or shared for advertising.
              </p>
              <div className="contact-note__meta">
                <span>
                  <MapPin size={15} strokeWidth={1.5} aria-hidden="true" /> {SITE.location}
                </span>
                <span>Exact directions are shared by our team after you enquire.</span>
              </div>
              <Link to="/faq" className="text-link">
                Read common questions
                <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
