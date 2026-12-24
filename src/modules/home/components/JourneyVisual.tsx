import { Component, useEffect, useState, type ReactNode } from 'react'
import { STAGES } from '../../../shared/content/journey'
import { cn } from '../../../shared/lib/utils'
import JourneyCanvas from './JourneyCanvas'

function supportsWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

interface FallbackProps {
  activeStage: number
  spaceFocus: 'hall' | 'rooftop'
  diningDusk: boolean
}

/** Still-image stage used before WebGL boots, on reduced-motion, and when WebGL is unavailable. */
export function JourneyFallback({ activeStage, spaceFocus, diningDusk }: FallbackProps) {
  return (
    <div className="journey__fallback" aria-hidden="true">
      {STAGES.map((stage, index) => {
        let src = stage.image
        if (stage.key === 'spaces' && spaceFocus === 'rooftop' && stage.alternateImage) {
          src = stage.alternateImage
        }
        if (stage.key === 'dining' && diningDusk && stage.alternateImage) {
          src = stage.alternateImage
        }
        return (
          <img
            key={stage.key}
            src={src}
            alt=""
            className={cn(
              'journey__fallback-image',
              index === activeStage && 'is-active',
              stage.dusk > 0.5 && 'is-dusk',
              stage.dawn > 0.2 && 'is-dawn',
            )}
            draggable={false}
          />
        )
      })}
    </div>
  )
}

class CanvasBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // The still fallback keeps the journey readable; no need to surface a WebGL error to visitors.
  }

  render() {
    if (this.state.failed) return this.props.fallback
    return this.props.children
  }
}

interface JourneyVisualProps {
  active: boolean
  activeStage: number
  spaceFocus: 'hall' | 'rooftop'
  diningDusk: boolean
  reducedMotion: boolean
}

export default function JourneyVisual({
  active,
  activeStage,
  spaceFocus,
  diningDusk,
  reducedMotion,
}: JourneyVisualProps) {
  const [webglReady, setWebglReady] = useState(false)

  useEffect(() => {
    setWebglReady(supportsWebGL())
  }, [])

  const fallback = (
    <JourneyFallback activeStage={activeStage} spaceFocus={spaceFocus} diningDusk={diningDusk} />
  )

  return (
    <div className={cn('journey__visual', reducedMotion && 'is-reduced-motion')} aria-hidden="true">
      {fallback}
      {!reducedMotion && webglReady && (
        <CanvasBoundary fallback={null}>
          <JourneyCanvas active={active} />
        </CanvasBoundary>
      )}
      <div className="journey__vignette" />
      <div className="journey__grain" />
    </div>
  )
}
