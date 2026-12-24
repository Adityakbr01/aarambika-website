import { Link, Navigate, useParams } from 'react-router'
import { ArrowLeft, ArrowUpRight, CalendarDays } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { GalleryGrid } from '../../gallery'
import { SPACE_PAGES, isSpaceSlug, pickGallery } from '../content'

export function SpaceDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const valid = isSpaceSlug(slug)
  const space = valid ? SPACE_PAGES[slug] : null

  usePageMeta(
    space ? space.eyebrow : 'Spaces',
    space
      ? `${space.eyebrow} at Aarambika, Bengaluru — concept visuals, capacity notes and how to request it for your celebration.`
      : undefined,
  )

  if (!space) return <Navigate to="/spaces" replace />

  const gallery = pickGallery(space.galleryIds)
  const otherSlug = space.slug === 'hall' ? 'rooftop-garden' : 'hall'
  const other = SPACE_PAGES[otherSlug]

  return (
    <>
      <PageHero
        eyebrow={space.eyebrow}
        title={
          <>
            {space.titleLead} <em>{space.titleEmphasis}</em>
          </>
        }
        intro={space.intro}
        image={space.image}
        imageAlt={space.imageAlt}
        focus={space.focus}
      />

      <section className="section section--ivory space-detail">
        <div className="container space-detail__grid">
          <Reveal className="space-detail__main">
            <p className="eyebrow">At a glance</p>
            <dl className="detail-facts">
              {space.facts.map((fact) => (
                <div key={fact.label} className="detail-fact">
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>

            <div className="space-detail__notes">
              {space.notes.map((note) => (
                <div key={note.title} className="space-detail__note">
                  <h2>{note.title}</h2>
                  <p>{note.text}</p>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal className="space-detail__side" delay={120}>
            <div className="space-detail__card">
              <p className="eyebrow eyebrow--light">Request this space</p>
              <h2 className="space-detail__card-title">
                Bring your date and guest estimate.
              </h2>
              <p className="space-detail__card-text">
                We’ll call you to check availability, talk through the flow of your celebration and
                confirm what fits best.
              </p>
              <Link
                to="/booking"
                state={space.bookingState}
                className="btn btn--champagne btn--block"
              >
                <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
                Start a booking request
              </Link>
              <Link
                to="/enquire"
                state={{
                  message: `I’d like to know more about the ${space.eyebrow} at Aarambika.`,
                  source: `space-${space.slug}-aside`,
                }}
                className="btn btn--outline-light btn--block"
              >
                Ask a question
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <p className="space-detail__card-note">
                A request does not block a date. Final capacities are confirmed with your proposal.
              </p>
            </div>

            <Link to={`/spaces/${other.slug}`} className="space-detail__other">
              <span className="space-detail__other-label">Also explore</span>
              <span className="space-detail__other-name">
                {other.titleLead} {other.titleEmphasis}
              </span>
              <ArrowUpRight size={18} strokeWidth={1.4} aria-hidden="true" />
            </Link>

            <Link to="/spaces" className="text-link">
              <ArrowLeft size={15} strokeWidth={1.6} aria-hidden="true" />
              All spaces
            </Link>
          </Reveal>
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="section section--forest space-detail__gallery">
          <div className="container">
            <Reveal className="section__head">
              <p className="eyebrow eyebrow--light">Concept visuals</p>
              <h2 className="section__title section__title--light">
                The direction, <em>in pictures.</em>
              </h2>
              <p className="section__lead section__lead--light">
                Concept visuals created to share the design direction for this space. They are not
                final photographs of the completed venue.
              </p>
            </Reveal>
            <GalleryGrid items={gallery} />
          </div>
        </section>
      )}

      <CtaBand
        eyebrow="Your celebration"
        title={
          <>
            Let’s begin with <em>your date.</em>
          </>
        }
        text="Send a booking request with this space in mind. Our team will call you to check your date and walk you through the options."
        image={space.image}
        primaryState={space.bookingState}
        secondaryState={{ message: "I’d like to arrange a visit to Aarambika.", source: 'space-cta' }}
      />
    </>
  )
}
