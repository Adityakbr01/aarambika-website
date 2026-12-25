import { lazy, Suspense, useEffect } from 'react'

export type GardenScene = { release: (x: number, y: number) => void }
export type SceneProps = { onReady?: (scene: GardenScene | null) => void; onProgress?: (fraction: number | null) => void }

function Still({ onReady }: SceneProps) {
  useEffect(() => { onReady?.(null) }, [onReady])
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
