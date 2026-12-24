import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, CalendarDays, MessageCircle } from 'lucide-react'

interface CtaBandProps {
  eyebrow?: string
  title: ReactNode
  text: string
  /** Optional background concept image; a dusk forest tone is used when omitted. */
  image?: string
  primaryLabel?: string
  primaryTo?: string
  primaryState?: unknown
  secondaryLabel?: string
  secondaryTo?: string
  secondaryState?: unknown
  note?: string
}

/** Shared closing invitation used at the foot of every inner page. */
export function CtaBand({
  eyebrow = 'Begin with a hello',
  title,
  text,
  image = '/images/arrival-gate.jpg',
  primaryLabel = 'Plan your celebration',
  primaryTo = '/booking',
  primaryState,
  secondaryLabel = 'Send an enquiry',
  secondaryTo = '/enquire',
  secondaryState,
  note,
}: CtaBandProps) {
  return (
    <section className="cta-band">
      <div className="cta-band__media" aria-hidden="true">
        <img src={image} alt="" loading="lazy" decoding="async" />
      </div>
      <div className="cta-band__scrim" aria-hidden="true" />
      <div className="container cta-band__inner">
        <p className="eyebrow eyebrow--light">{eyebrow}</p>
        <h2 className="cta-band__title">{title}</h2>
        <p className="cta-band__text">{text}</p>
        <div className="cta-band__actions">
          <Link to={primaryTo} state={primaryState as never} className="btn btn--champagne">
            <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
            {primaryLabel}
          </Link>
          {secondaryLabel && secondaryTo && (
            <Link to={secondaryTo} state={secondaryState as never} className="btn btn--outline-light">
              <MessageCircle size={17} strokeWidth={1.5} aria-hidden="true" />
              {secondaryLabel}
              <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          )}
        </div>
        {note && <p className="cta-band__note">{note}</p>}
      </div>
    </section>
  )
}
