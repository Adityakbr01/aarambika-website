import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, CalendarDays, Check } from 'lucide-react'
import { EVENTS } from '../../../shared/content/site'
import { describeAreas } from '../../../shared/lib/validation'
import { formatDateRange } from '../../../shared/lib/utils'
import type { BookingResult } from '../types'

interface BookingSuccessProps {
  result: BookingResult
  onReset: () => void
}

/** Confirmation panel shown after the API accepts a booking request. */
export function BookingSuccess({ result, onReset }: BookingSuccessProps) {
  const { data } = result
  const event = EVENTS.find((option) => option.id === data.eventType)
  const firstName = data.fullName.trim().split(/\s+/)[0] || 'there'
  const reference = result.id ? result.id.slice(0, 8).toUpperCase() : '—'

  return (
    <div className="form-success" role="status" aria-live="polite">
      <span className="form-success__mark" aria-hidden="true">
        <Check size={26} strokeWidth={1.5} />
      </span>
      <p className="eyebrow">Request received</p>
      <h2 className="form-success__title">
        Thank you, <em>{firstName}.</em>
      </h2>
      <p className="form-success__message">{result.message}</p>

      <dl className="form-success__summary">
        <div>
          <dt>Reference</dt>
          <dd>{reference}</dd>
        </div>
        <div>
          <dt>Occasion</dt>
          <dd>{event?.label ?? 'Celebration'}</dd>
        </div>
        <div>
          <dt>Dates</dt>
          <dd>{formatDateRange(data.startDate, data.endDate)}</dd>
        </div>
        <div>
          <dt>Guests</dt>
          <dd>About {data.guests}</dd>
        </div>
        <div>
          <dt>Spaces</dt>
          <dd>{describeAreas(data.areas).join(', ')}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{data.phone}</dd>
        </div>
      </dl>

      <div className="form-success__next">
        <p>
          Our team will call you on the number you shared to check your date. Nothing is confirmed
          or blocked until you speak with us.
        </p>
      </div>

      <div className="form-success__actions">
        <button type="button" className="btn btn--forest" onClick={onReset}>
          <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
          Send another request
        </button>
        <Link to="/" className="btn btn--ghost">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/gallery" className="text-link">
          Browse concept visuals
          <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
