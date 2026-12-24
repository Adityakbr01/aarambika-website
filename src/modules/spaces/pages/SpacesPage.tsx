import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { SpaceCard } from '../components/SpaceCard'
import { SPACE_PAGES } from '../content'

export function SpacesPage() {
  usePageMeta(
    'Spaces',
    'Explore the Grand Convention Hall and Rooftop Garden at Aarambika — a Bali-inspired venue in Bengaluru for weddings, receptions and celebrations.',
  )

  const hall = SPACE_PAGES.hall
  const rooftop = SPACE_PAGES['rooftop-garden']

  return (
    <>
      <PageHero
        eyebrow="Spaces"
        title={
          <>
            Two atmospheres, <em>one address.</em>
          </>
        }
        intro="A hall imagined beneath a steep tiled roof, and an open-air rooftop garden above it. Choose the setting that suits your occasion — or move between both."
        image="/images/hall-elevation.jpg"
        imageAlt="Concept elevation of the convention hall with a steep tiled roof and columned veranda"
        focus="52% 48%"
      />

      <section className="section section--ivory spaces-page">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">The main spaces</p>
            <h2 className="section__title">
              Find the room <em>for your day.</em>
            </h2>
            <p className="section__lead">
              Each space has its own character. Our team will help you decide what suits your guest
              count, the time of day and the flow you have in mind.
            </p>
          </Reveal>

          <div className="space-rows">
            <Reveal>
              <SpaceCard space={hall} />
            </Reveal>
            <Reveal delay={100}>
              <SpaceCard space={rooftop} flipped />
            </Reveal>
          </div>

          <Reveal className="spaces-intro" delay={140}>
            <div>
              <p className="eyebrow">Also at the venue</p>
              <h2 className="section__title section__title--sm">
                An intimate corner, <em>beneath the pergola.</em>
              </h2>
              <p className="section__lead">
                A garden seating area for up to 15 guests — imagined for a quiet ceremony, a
                mehendi corner or family portraits. Tell us how you would like to use it.
              </p>
              <Link to="/booking" state={{ source: 'spaces-pergola' }} className="text-link">
                Include the pergola in a request
                <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
              </Link>
            </div>
            <figure className="media-frame media-frame--small">
              <img
                src="/images/flower-well.jpg"
                alt="Stone well under a timber canopy, draped in pink and purple flowering vines"
                loading="lazy"
                decoding="async"
              />
              <figcaption>
                <span className="concept-tag">Concept visual</span>
                The Flower Well — one of the garden’s quiet backdrops.
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="Ready to choose?"
        title={
          <>
            Let’s match the space <em>to your occasion.</em>
          </>
        }
        text="Send a booking request with the spaces you have in mind, or ask us a question. Our team will call you to check your date and guide you from there."
        image="/images/garden-statues.jpg"
        secondaryState={{ source: 'spaces-cta' }}
      />
    </>
  )
}
