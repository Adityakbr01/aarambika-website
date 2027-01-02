import { lazy, Suspense, useEffect } from 'react'
import sharedStyles from './modules/home/components/Shared.module.css'
import { magnetize } from './lib/sheryMotion'
import { SiteDataProvider } from './context/SiteDataContext'

import HomePage from './modules/home/pages/HomePage'
import { useMotionPrefs } from './hooks/useMotionPrefs'
import { useSmoothScroll } from './hooks/useSmoothScroll'

const CrmApp = lazy(() => import('./modules/crm/CrmApp'))

function isCrmPath() {
  const path = location.pathname.replace(/\/+$/, '') || '/'
  return path === '/crm' || path.startsWith('/crm/')
}

function WebsiteApp() {
  const { reducedMotion } = useMotionPrefs()
  useSmoothScroll(reducedMotion)
  useEffect(() => { magnetize() }, [])

  return (
    <div className={sharedStyles.appShell}>
      <HomePage />
    </div>
  )
}

export default function App() {
  if (isCrmPath()) {
    return (
      <Suspense fallback={<div style={{ minHeight: '100vh', background: '#f6f4ef' }} />}>
        <CrmApp />
      </Suspense>
    )
  }

  return <SiteDataProvider><WebsiteApp /></SiteDataProvider>
}
