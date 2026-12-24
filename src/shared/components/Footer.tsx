import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react'
import { SITE, VISIT_MESSAGE } from '../content/site'
import { scrollToHash } from '../lib/scroll'
import { BrandMark } from './Brand'

const YEAR = new Date().getFullYear()

export function Footer() {
  const location = useLocation()
  const navigate = useNavigate()
  const isHome = location.pathname === '/'

  const goTop = () => {
    if (isHome) {
      window.history.replaceState(null, '', '/')
      scrollToHash('#top', 0)
      const main = document.getElementById('main-content')
      window.setTimeout(() => main?.focus({ preventScroll: true }), 80)
    } else {
      navigate('/')
    }
  }

  return (
    <footer className="site-footer">
      <div className="site-footer__glow" aria-hidden="true" />
      <div className="container site-footer__top">
        <div className="site-footer__brand">
          <Link to="/" className="footer-brand" aria-label="Aarambika — home">
            <BrandMark className="footer-brand__mark" />
            <span>
              <span className="footer-brand__name">Aarambika</span>
              <span className="footer-brand__tag">Convention Hall · Rooftop Garden</span>
            </span>
          </Link>
          <p className="site-footer__statement">
            A Bali-inspired convention hall and rooftop garden in {SITE.location}, made for
            celebrations that feel close to nature.
          </p>
          <p className="site-footer__note">
            Images on this website are concept visuals. Final photography and approved renders will
            follow.
          </p>
        </div>

        <div className="site-footer__col">
          <p className="footer-heading">Venue</p>
          <Link to="/about">Our story</Link>
          <Link to="/spaces/hall">Grand Convention Hall</Link>
          <Link to="/spaces/rooftop-garden">Rooftop Garden</Link>
          <Link to="/dining">Dining</Link>
          <Link to="/amenities">Guest facilities</Link>
          <Link to="/gallery">Gallery</Link>
        </div>

        <div className="site-footer__col">
          <p className="footer-heading">Plan</p>
          <Link to="/celebrations">Celebrations</Link>
          <Link to="/booking">Booking request</Link>
          <Link to="/enquire">Enquiry</Link>
          <Link to="/enquire" state={{ message: VISIT_MESSAGE, source: 'footer' }}>
            Request a visit
          </Link>
          <Link to="/faq">Questions</Link>
        </div>

        <div className="site-footer__col">
          <p className="footer-heading">Contact</p>
          <span className="site-footer__static">{SITE.location}</span>
          <span className="site-footer__static site-footer__static--muted">
            Verified directions for both entrances are shared by our team after you enquire.
          </span>
          <Link to="/enquire" state={{ source: 'footer-contact' }} className="footer-contact-link">
            <Mail size={15} strokeWidth={1.5} aria-hidden="true" /> Write to our team
          </Link>
          <Link to="/contact" className="footer-contact-link">
            All contact options <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="container site-footer__bottom">
        <p>© {YEAR} {SITE.name}. All rights reserved.</p>
        <div className="site-footer__legal">
          <Link to="/privacy">Privacy notice</Link>
          <button type="button" className="to-top" onClick={goTop}>
            Back to top <ArrowUp size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  )
}
