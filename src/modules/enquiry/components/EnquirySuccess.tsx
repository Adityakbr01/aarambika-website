import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, MessageCircle } from 'lucide-react'
import type { EnquiryResult } from '../types'

interface EnquirySuccessProps {
  result: EnquiryResult
  onReset: () => void
}

/** Confirmation panel shown after the API accepts an enquiry. */
export function EnquirySuccess({ result, onReset }: EnquirySuccessProps) {
  const firstName = result.data.fullName.trim().split(/\s+/)[0] || 'there'
  const reference = result.id ? result.id.slice(0, 8).toUpperCase() : '—'

  return (
    <div className="form-success" role="status" aria-live="polite">
      <span className="form-success__mark" aria-hidden="true">
        <MessageCircle size={24} strokeWidth={1.5} />
      </span>
      <p className="eyebrow">Message received</p>
      <h2 className="form-success__title">
        Thank you, <em>{firstName}.</em>
      </h2>
      <p className="form-success__message">{result.message}</p>

      <dl className="form-success__summary form-success__summary--pair">
        <div>
          <dt>Reference</dt>
          <dd>{reference}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{result.data.phone}</dd>
        </div>
      </dl>

      <div className="form-success__next">
        <p>
          We’ll call the number you shared. If you remember something else you wanted to ask, send
          another message or start a booking request when you’re ready.
        </p>
      </div>

      <div className="form-success__actions">
        <button type="button" className="btn btn--forest" onClick={onReset}>
          <MessageCircle size={17} strokeWidth={1.5} aria-hidden="true" />
          Send another message
        </button>
        <Link to="/" className="btn btn--ghost">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/booking" state={{ source: 'enquiry-success' }} className="text-link">
          Start a booking request
          <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
