import { Link, useNavigate } from 'react-router'
import { ArrowUpRight, CalendarCheck, MessageCircle, PhoneCall } from 'lucide-react'
import { SITE, VISIT_MESSAGE } from '../../../shared/content/site'

/** Side column for the booking page: what happens next, plus a quieter route to a visit. */
export function BookingAside() {
  const navigate = useNavigate()

  return (
    <aside className="form-aside" aria-label="What happens next">
      <div className="form-aside__card">
        <p className="eyebrow">What happens next</p>
        <h2 className="form-aside__title">A call, then a plan.</h2>
        <ol className="form-aside__steps">
          <li>
            <span className="form-aside__icon" aria-hidden="true">
              <CalendarCheck size={17} strokeWidth={1.5} />
            </span>
            <div>
              <p className="form-aside__step-title">You share your preference</p>
              <p className="form-aside__step-text">
                An occasion, a date or a range, the spaces you have in mind and a guest estimate.
              </p>
            </div>
          </li>
          <li>
            <span className="form-aside__icon" aria-hidden="true">
              <PhoneCall size={17} strokeWidth={1.5} />
            </span>
            <div>
              <p className="form-aside__step-title">Our team calls you</p>
              <p className="form-aside__step-text">
                We check availability for your date and understand what your celebration needs.
              </p>
            </div>
          </li>
          <li>
            <span className="form-aside__icon" aria-hidden="true">
              <MessageCircle size={17} strokeWidth={1.5} />
            </span>
            <div>
              <p className="form-aside__step-title">We shape the details together</p>
              <p className="form-aside__step-text">
                Spaces, dining and flow are discussed with you before anything is confirmed.
              </p>
            </div>
          </li>
        </ol>
      </div>

      <div className="form-aside__note">
        <p className="form-aside__note-title">A request, not a reservation</p>
        <p className="form-aside__note-text">
          Sending this form does not confirm or block a date, and no payment is collected online.
          Our team confirms availability with you directly.
        </p>
      </div>

      <div className="form-aside__links">
        <button
          type="button"
          className="text-link"
          onClick={() =>
            navigate('/enquire', { state: { message: VISIT_MESSAGE, source: 'booking-aside' } })
          }
        >
          Request a venue visit
          <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <Link
          to="/enquire"
          state={{ source: 'booking-aside' }}
          className="text-link"
        >
          Only have a question? Enquire instead
          <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </Link>
        <p className="form-aside__meta">{SITE.location}</p>
      </div>
    </aside>
  )
}
