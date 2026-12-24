import { Link } from 'react-router'
import { ArrowUpRight, CalendarDays, MessageCircle, PhoneCall } from 'lucide-react'
import { SITE, VISIT_MESSAGE } from '../../../shared/content/site'

/** Side column for the enquiry page: what to expect and a link to the fuller booking form. */
export function EnquiryAside() {
  return (
    <aside className="form-aside" aria-label="About enquiries">
      <div className="form-aside__card">
        <p className="eyebrow">A short conversation</p>
        <h2 className="form-aside__title">Three fields. That’s all.</h2>
        <ul className="form-aside__steps">
          <li>
            <span className="form-aside__icon" aria-hidden="true">
              <MessageCircle size={17} strokeWidth={1.5} />
            </span>
            <div>
              <p className="form-aside__step-title">Tell us what’s on your mind</p>
              <p className="form-aside__step-text">
                A question about the venue, a date you’re considering, a visit, or a menu idea.
              </p>
            </div>
          </li>
          <li>
            <span className="form-aside__icon" aria-hidden="true">
              <PhoneCall size={17} strokeWidth={1.5} />
            </span>
            <div>
              <p className="form-aside__step-title">Our team calls you back</p>
              <p className="form-aside__step-text">
                We’d rather talk it through than send a back-and-forth email.
              </p>
            </div>
          </li>
        </ul>
      </div>

      <div className="form-aside__note">
        <p className="form-aside__note-title">Thinking of a visit?</p>
        <p className="form-aside__note-text">
          Visits are welcome by prior arrangement. Send “{VISIT_MESSAGE}” and our team will call
          you to find a convenient time.
        </p>
      </div>

      <div className="form-aside__links">
        <Link to="/booking" state={{ source: 'enquiry-aside' }} className="text-link">
          <CalendarDays size={15} strokeWidth={1.5} aria-hidden="true" />
          Ready with a date? Start a booking request
          <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </Link>
        <p className="form-aside__meta">{SITE.location}</p>
      </div>
    </aside>
  )
}
