import { Link, useLocation } from 'react-router'
import { CalendarDays, MessageCircle } from 'lucide-react'
import { VISIT_MESSAGE } from '../content/site'

/** Mobile-only sticky pair of primary actions. Hidden inside both forms. */
export function MobileActionBar() {
  const { pathname } = useLocation()
  const hidden = pathname === '/booking' || pathname === '/enquire'
  if (hidden) return null

  return (
    <div className="mobile-action-bar" aria-label="Quick actions">
      <Link
        to="/enquire"
        state={{ message: VISIT_MESSAGE, source: 'mobile-bar' }}
        className="mobile-action-bar__ghost"
      >
        <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" />
        <span>Enquiry</span>
      </Link>
      <Link to="/booking" state={{ source: 'mobile-bar' }} className="mobile-action-bar__primary">
        <CalendarDays size={18} strokeWidth={1.5} aria-hidden="true" />
        <span>Booking</span>
      </Link>
    </div>
  )
}
