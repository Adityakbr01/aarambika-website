import { lazy, Suspense, useEffect } from 'react'

const Scene = lazy(() => import('./FacadeExperience').then(module => ({ default: module.FacadeExperience })))

export function Facade() {
  return <Suspense fallback={null}><Scene/></Suspense>
}

/** Full-screen, overlay-free cinematic landing: the 3D scene plays automatically on load. */
export function CinematicHome() {
  useEffect(() => {
    document.title = 'Aarambika | Where Nature Celebrates With You'
  }, [])

  return (
    <main id="main" className="cinematic">
      <Facade />
    </main>
  )
}
