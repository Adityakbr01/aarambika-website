import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowUpRight, CalendarDays, Menu, MessageCircle, X } from 'lucide-react'
import { APPROACHES, SITE, VISIT_MESSAGE } from '../content/site'
import { getLenis, scrollToHash } from '../lib/scroll'
import { cn } from '../lib/utils'
import { Brand } from './Brand'

export const NAV_LINKS = [
  { label: 'Spaces', href: '/#spaces' },
  { label: 'Celebrations', href: '/#celebrations' },
  { label: 'Dining', href: '/#dining' },
  { label: 'Gallery', href: '/#gallery' },
  { label: 'Location', href: '/#location' },
] as const

export function SiteHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const isHome = location.pathname === '/'
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [pastJourney, setPastJourney] = useState(false)

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24)
      if (isHome) {
        const mark = document.getElementById('after-journey')
        const threshold = mark ? mark.getBoundingClientRect().top : window.innerHeight * 0.9
        setPastJourney(threshold < 96)
      } else {
        setPastJourney(true)
      }
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [isHome, location.key])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname, location.key])

  useEffect(() => {
    if (!menuOpen) return
    const lenis = getLenis()
    lenis?.stop()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      lenis?.start()
    }
  }, [menuOpen])

  const overlay = (isHome && !pastJourney) || menuOpen
  const compact = scrolled || !isHome || menuOpen

  const handleAnchor = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const [path, hash] = href.split('#')
    if (path !== '/' || !hash) return
    event.preventDefault()
    setMenuOpen(false)
    if (isHome) {
      window.history.replaceState(null, '', `/#${hash}`)
      scrollToHash(`#${hash}`)
    } else {
      navigate(`/#${hash}`)
    }
  }

  const goToEnquire = (message: string) => {
    setMenuOpen(false)
    navigate('/enquire', { state: { message, source: 'announcement' } })
  }

  return (
    <>
      <header
        className={cn(
          'site-header',
          overlay ? 'is-overlay' : 'is-solid',
          compact && 'is-compact',
          menuOpen && 'is-menu-open',
        )}
      >
        {isHome && (
          <div className="announcement">
            <div className="announcement__inner">
              <span className="announcement__dot" aria-hidden="true" />
              <span>{SITE.announcement}</span>
              <button
                type="button"
                className="announcement__link"
                onClick={() => goToEnquire(VISIT_MESSAGE)}
              >
                Request a Visit <ArrowUpRight size={13} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="site-header__bar">
          <Brand tone={overlay ? 'light' : 'dark'} className="site-header__brand" />

          <nav className="site-header__nav" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={(event) => handleAnchor(event, link.href)}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="site-header__actions">
            <Link to="/enquire" state={{ source: 'header' }} className="header-link header-link--ghost">
              Enquiry
            </Link>
            <Link to="/booking" state={{ source: 'header' }} className="btn btn--forest btn--sm header-book">
              Booking
              <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div id="mobile-menu" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-menu__inner">
            <p className="eyebrow eyebrow--light">Explore Aarambika</p>
            <nav className="mobile-menu__nav" aria-label="Mobile navigation">
              {NAV_LINKS.map((link, index) => (
                <a
                  key={link.href}
                  href={link.href}
                  style={{ '--menu-index': index } as CSSProperties}
                  onClick={(event) => handleAnchor(event, link.href)}
                >
                  <span className="mobile-menu__num">0{index + 1}</span>
                  {link.label}
                  <ArrowUpRight size={20} strokeWidth={1.2} aria-hidden="true" />
                </a>
              ))}
            </nav>
            <div className="mobile-menu__secondary">
              <Link to="/about" onClick={() => setMenuOpen(false)}>Our story</Link>
              <Link to="/amenities" onClick={() => setMenuOpen(false)}>Guest facilities</Link>
              <Link to="/faq" onClick={() => setMenuOpen(false)}>Questions</Link>
              <Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
            </div>
            <div className="mobile-menu__cta">
              <Link to="/booking" className="btn btn--champagne btn--block" onClick={() => setMenuOpen(false)}>
                <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" /> Plan your celebration
              </Link>
              <Link
                to="/enquire"
                state={{ message: VISIT_MESSAGE, source: 'mobile-menu' }}
                className="btn btn--outline-light btn--block"
                onClick={() => setMenuOpen(false)}
              >
                <MessageCircle size={17} strokeWidth={1.5} aria-hidden="true" /> Request a visit
              </Link>
            </div>
            <p className="mobile-menu__meta">
              {SITE.location} · {APPROACHES.length} approaches
            </p>
          </div>
        </div>
      )}
    </>
  )
}
