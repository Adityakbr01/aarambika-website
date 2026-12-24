import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { SiteHeader } from './components/SiteHeader'
import { MobileActionBar } from './components/MobileActionBar'
import { Footer } from './components/Footer'
import { ScrollTrigger } from './lib/gsap'
import { scrollToHash, scrollToTop } from './lib/scroll'
import { HomePage } from '../modules/home'
import { BookingPage } from '../modules/booking'
import { EnquirePage } from '../modules/enquiry'
import { AboutPage } from '../modules/about'
import { SpacesPage, SpaceDetailPage } from '../modules/spaces'
import { CelebrationsPage } from '../modules/celebrations'
import { DiningPage } from '../modules/dining'
import { AmenitiesPage } from '../modules/amenities'
import { GalleryPage } from '../modules/gallery'
import { FaqPage } from '../modules/faq'
import { ContactPage } from '../modules/contact'
import { PrivacyPage, NotFoundPage } from '../modules/legal'
import { useSmoothScroll } from './hooks/useSmoothScroll'

const FORM_ROUTES = new Set(['/booking', '/enquire'])

/** Route-level scroll behaviour: new pages start at the top; hash links land on their section. */
function ScrollManager() {
  const { pathname, hash, key } = useLocation()

  useEffect(() => {
    // The home page resolves its own hash arrivals once the journey layout is measured.
    if (hash && pathname === '/') return
    if (hash) {
      const frame = window.requestAnimationFrame(() => scrollToHash(hash))
      return () => window.cancelAnimationFrame(frame)
    }
    scrollToTop()
    // Re-measure triggers for the new page once it has painted (Lenis jumps synchronously).
    const frame = window.requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, key, hash])

  return null
}

/** Global chrome around every page; footer and mobile action bar step aside on form routes. */
function Shell() {
  useSmoothScroll()
  const { pathname } = useLocation()
  const isFormRoute = FORM_ROUTES.has(pathname)

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <ScrollManager />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/enquire" element={<EnquirePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/spaces" element={<SpacesPage />} />
          <Route path="/spaces/:slug" element={<SpaceDetailPage />} />
          <Route path="/celebrations" element={<CelebrationsPage />} />
          <Route path="/dining" element={<DiningPage />} />
          <Route path="/amenities" element={<AmenitiesPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isFormRoute && <Footer />}
      <MobileActionBar />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  )
}
