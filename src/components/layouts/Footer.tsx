import { ArrowUp } from 'lucide-react'
import { BrandMark, EstateSeal } from '../BrandMark'
import { NAV_LINKS, SITE_META } from '../../constant/site'
import { scrollToSection } from '../../lib/utils'

interface FooterProps {
  onOpenBooking: () => void
  onOpenEnquiry: (prefill?: string) => void
}

const CURRENT_YEAR = new Date().getFullYear()

export function Footer({ onOpenBooking, onOpenEnquiry }: FooterProps) {
  return (
    <footer className="site-footer" id="contact">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <BrandMark className="brand-mark--light" />
          <p className="site-footer__note">
            A Bali-inspired convention hall and rooftop garden in {SITE_META.location}. Exact
            addresses, verified gate pins and finalised capacities are shared directly by our team
            after an enquiry.
          </p>
          <EstateSeal className="site-footer__seal" />
        </div>

        <div className="site-footer__cols">
          <div>
            <h3 className="site-footer__heading">Venue</h3>
            <ul className="site-footer__list">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault()
                      scrollToSection(item.href)
                    }}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="site-footer__heading">Plan</h3>
            <ul className="site-footer__list">
              <li>
                <button type="button" onClick={onOpenBooking}>
                  Booking Request
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenEnquiry()}>
                  General Enquiry
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenEnquiry(SITE_META.announcementPrefill)}>
                  Request a Visit
                </button>
              </li>
              <li>
                <a
                  href="#faq"
                  onClick={(e) => {
                    e.preventDefault()
                    scrollToSection('faq')
                  }}
                >
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="site-footer__heading">Connect</h3>
            <p className="site-footer__pending">
              Direct phone, email and verified map links will be published upon launch confirmation.
              For now, reach our team through Booking or Enquiry.
            </p>
            <button
              type="button"
              className="btn btn--outline-light btn--sm site-footer__top-btn"
              onClick={() => scrollToSection('top')}
            >
              <ArrowUp size={14} aria-hidden="true" />
              Back to Top
            </button>
          </div>
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="container site-footer__bottom-inner">
          <p>© {CURRENT_YEAR} {SITE_META.brand} · {SITE_META.location}</p>
          <p>Pre-opening preview · Concept visuals shown throughout</p>
        </div>
      </div>
    </footer>
  )
}
