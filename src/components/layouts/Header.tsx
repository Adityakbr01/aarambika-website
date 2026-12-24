import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { NAV_LINKS, SITE_META } from '../../constant/site'
import { scrollToSection } from '../../lib/utils'
import { BrandMark } from '../BrandMark'

interface HeaderProps {
  solid: boolean
  modalOpen: boolean
  onOpenBooking: (presetEventId?: string) => void
  onOpenEnquiry: (prefill?: string) => void
}

export function Header({ solid, modalOpen, onOpenBooking, onOpenEnquiry }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('is-menu-open', menuOpen)
    return () => document.documentElement.classList.remove('is-menu-open')
  }, [menuOpen])

  const handleNav = (href: string) => {
    setMenuOpen(false)
    scrollToSection(href)
  }

  return (
    <>
      {/* 01 — Slim announcement strip that scrolls away naturally */}
      <div className="announcement-bar" role="region" aria-label="Venue preview announcement">
        <div className="container announcement-bar__inner">
          <p className="announcement-bar__text">{SITE_META.announcement}</p>
          <button
            type="button"
            className="announcement-bar__cta"
            onClick={() => onOpenEnquiry(SITE_META.announcementPrefill)}
          >
            Request a Visit
          </button>
        </div>
      </div>

      {/* Persistent header */}
      <header className={`site-header ${solid ? 'site-header--solid' : ''}`}>
        <div className="site-header__inner">
          <a
            href="#top"
            className="site-header__logo"
            aria-label="Aarambika home"
            onClick={(e) => {
              e.preventDefault()
              handleNav('top')
            }}
          >
            <BrandMark />
          </a>

          <nav className="site-header__nav" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="site-header__link"
                onClick={(e) => {
                  e.preventDefault()
                  handleNav(item.href)
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="site-header__actions">
            <button
              type="button"
              className="btn btn--sm btn--outline-header"
              onClick={() => onOpenEnquiry()}
            >
              Enquiry
            </button>
            <button
              type="button"
              className="btn btn--sm btn--champagne"
              onClick={() => onOpenBooking()}
            >
              Booking
            </button>
          </div>

          <button
            type="button"
            className="site-header__burger"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Mobile full-height forest drawer */}
      <div
        className={`mobile-drawer ${menuOpen ? 'is-open' : ''}`}
        aria-hidden={!menuOpen}
      >
        <nav className="mobile-drawer__nav" aria-label="Mobile navigation">
          {NAV_LINKS.map((item, idx) => (
            <a
              key={item.href}
              href={item.href}
              className="mobile-drawer__link"
              tabIndex={menuOpen ? 0 : -1}
              onClick={(e) => {
                e.preventDefault()
                handleNav(item.href)
              }}
            >
              <span className="mobile-drawer__n">0{idx + 1}</span>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="mobile-drawer__actions">
          <button
            type="button"
            className="btn btn--champagne btn--block"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => {
              setMenuOpen(false)
              onOpenBooking()
            }}
          >
            Booking
          </button>
          <button
            type="button"
            className="btn btn--outline-light btn--block"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => {
              setMenuOpen(false)
              onOpenEnquiry()
            }}
          >
            Enquiry
          </button>
        </div>
      </div>

      {/* Mobile bottom action bar — hidden whenever a request sheet is open */}
      {!modalOpen && (
        <div className="mobile-bar" role="region" aria-label="Quick actions">
          <button
            type="button"
            className="btn btn--outline-light btn--sm mobile-bar__btn"
            onClick={() => onOpenEnquiry()}
          >
            Enquiry
          </button>
          <button
            type="button"
            className="btn btn--champagne btn--sm mobile-bar__btn"
            onClick={() => onOpenBooking()}
          >
            Booking
          </button>
        </div>
      )}
    </>
  )
}
