import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { SiteHeader } from './components/SiteHeader'
import { MobileActionBar } from './components/MobileActionBar'
import { Footer } from './components/Footer'
import { ScrollTrigger } from './lib/gsap'
import { scrollToHash, scrollToTop } from './lib/scroll'
import { HomePage } from '../modules/home'
import { useSmoothScroll } from './hooks/useSmoothScroll'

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

/** Global chrome around the home journey. */
function Shell() {
  useSmoothScroll()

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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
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
