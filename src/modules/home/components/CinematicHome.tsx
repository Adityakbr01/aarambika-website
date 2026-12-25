import { lazy, Suspense, useEffect } from 'react'

export type SceneProps = { onReady?: (ready: boolean) => void; onProgress?: (fraction: number | null) => void }

function Still({ onReady }: SceneProps) {
  useEffect(() => { onReady?.(false) }, [onReady])
  return <div className="hero-scene garden-still" />
}

const Scene = lazy(() => import('./FacadeExperience')
  .then(module => ({ default: module.FacadeExperience }))
  .catch(() => ({ default: Still })))

export function Facade(props: SceneProps) {
  return <Suspense fallback={null}><Scene {...props}/></Suspense>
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
