import { Link } from 'react-router'
import { ArrowUpRight, Check } from 'lucide-react'
import type { SpacePageContent } from '../content'

interface SpaceCardProps {
  space: SpacePageContent
  /** Render the photo on the opposite side for alternating rows. */
  flipped?: boolean
}

/** Editorial row card for a venue space, used on the Spaces index page. */
export function SpaceCard({ space, flipped = false }: SpaceCardProps) {
  return (
    <article className={flipped ? 'space-row is-flipped' : 'space-row'}>
      <div className="space-row__media">
        <img
          src={space.cardImage}
          alt={space.cardImageAlt}
          loading="lazy"
          decoding="async"
          style={{ objectPosition: space.cardFocus }}
        />
        <span className="concept-tag">Concept visual</span>
      </div>
      <div className="space-row__body">
        <p className="eyebrow">{space.cardLabel}</p>
        <h2 className="space-row__title">
          {space.titleLead} <em>{space.titleEmphasis}</em>
        </h2>
        <p className="space-row__text">{space.cardText}</p>
        <ul className="tick-list tick-list--dark">
          {space.cardPoints.map((point) => (
            <li key={point}>
              <Check size={15} strokeWidth={1.8} aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
        <div className="space-row__actions">
          <Link to={`/spaces/${space.slug}`} className="btn btn--forest">
            Explore the {space.slug === 'hall' ? 'Grand Hall' : 'Rooftop Garden'}
            <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <Link
            to="/booking"
            state={{ source: `spaces-${space.slug}` }}
            className="text-link"
          >
            Request this space
            <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}
