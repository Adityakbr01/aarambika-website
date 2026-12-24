import type { RefObject } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { EVENTS } from '../../../shared/content/site'

interface CelebrationRailProps {
  railRef: RefObject<HTMLDivElement | null>
}

/** Horizontal rail of occasion ideas. Desktop scroll position follows the chapter's ScrollTrigger progress. */
export function CelebrationRail({ railRef }: CelebrationRailProps) {
  return (
    <div
      ref={railRef}
      className="rail"
      tabIndex={0}
      role="region"
      aria-label="Celebration ideas"
    >
      <div className="rail__track">
        {EVENTS.map((event) => (
          <article key={event.id} className="celebration-card">
            <div className="celebration-card__media">
              <img src={event.image} alt={event.imageAlt} loading="lazy" decoding="async" draggable={false} />
              <span className="concept-tag">Concept visual</span>
              {event.dateMode === 'multi' && <span className="celebration-card__badge">Multi-day</span>}
            </div>
            <div className="celebration-card__body">
              <h3 className="celebration-card__title">{event.label}</h3>
              <p className="celebration-card__text">{event.blurb}</p>
              <Link
                to="/booking"
                state={{ eventTypeId: event.id, source: 'home-celebrations' }}
                className="text-link"
                aria-label={`Start a booking request for ${event.label}`}
              >
                Request this date
                <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
      <p className="rail__hint">Drag or scroll sideways · Draft occasion list, confirmed with your proposal</p>
    </div>
  )
}
