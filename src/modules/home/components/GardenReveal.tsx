import { ArrowRight } from 'lucide-react'

export function GardenReveal({
  loading,
  skip,
  progress = null,
}: {
  loading: boolean
  skip: () => void
  progress?: number | null
}) {
  const pct = progress !== null ? Math.round(Math.min(1, Math.max(0, progress)) * 100) : null
  const statusLabel = pct === 100 ? 'Entering garden' : 'Preparing courtyard'
  const isDeterminate = pct !== null

  return (
    <div className="garden-curtain" data-determinate={isDeterminate} inert={!loading}>
      <div className="garden-curtain__door garden-curtain__door--left" aria-hidden="true" />
      <div className="garden-curtain__door garden-curtain__door--right" aria-hidden="true" />
      <div className="garden-curtain__frame" aria-hidden="true">
        <span className="gc-corner gc-tl" />
        <span className="gc-corner gc-tr" />
        <span className="gc-corner gc-bl" />
        <span className="gc-corner gc-br" />
      </div>

      <div className="garden-curtain__inner">
        <span className="garden-curtain__spacer" aria-hidden="true" />

        <div className="arrival-title">
          <svg className="arrival-crest" viewBox="0 0 120 136" fill="none" aria-hidden="true">
            <path
              className="crest-stroke crest-gable"
              pathLength="100"
              d="M14 48 L60 12 L106 48"
              stroke="var(--champagne)"
              strokeWidth="0.7"
            />
            <path
              className="crest-stroke crest-outer"
              pathLength="100"
              d="M28 118 V66 C28 48.327 42.327 34 60 34 C77.673 34 92 48.327 92 66 V118"
              stroke="var(--ivory)"
              strokeWidth="0.95"
            />
            <path
              className="crest-stroke crest-inner"
              pathLength="100"
              d="M41 118 V70 C41 59.507 49.507 51 60 51 C70.493 51 79 59.507 79 70 V118"
              stroke="var(--champagne)"
              strokeWidth="0.85"
            />
            <line
              className="crest-stroke crest-seam"
              pathLength="100"
              x1="60"
              y1="51"
              x2="60"
              y2="118"
              stroke="var(--champagne-soft)"
              strokeWidth="0.55"
              opacity="0.38"
            />
            <path
              className="crest-lotus"
              pathLength="100"
              d="M60 72 C55.2 82.2 55.2 92.6 60 101.5 C64.8 92.6 64.8 82.2 60 72 Z"
              fill="var(--champagne)"
              fillOpacity="0.1"
              stroke="var(--champagne-soft)"
              strokeWidth="0.95"
            />
            <line
              className="crest-stroke crest-base"
              pathLength="100"
              x1="12"
              y1="118"
              x2="108"
              y2="118"
              stroke="var(--champagne)"
              strokeWidth="0.8"
            />
          </svg>

          <div className="arrival-name" aria-hidden="true">
            <span>Aarambika</span>
          </div>
          <p className="arrival-place">Bengaluru, Karnataka</p>

          <div className="arrival-progress">
            <div className="arrival-line" aria-hidden="true">
              <span
                className="arrival-line__fill"
                style={isDeterminate ? { transform: `scaleX(${pct / 100})` } : undefined}
              />
            </div>
            <div className="arrival-meta">
              <span className="arrival-status">{statusLabel}</span>
              {isDeterminate && <span className="arrival-pct">{pct}%</span>}
            </div>
          </div>

          <span className="sr-only" role="status">
            {loading ? `${statusLabel}${isDeterminate ? `, ${pct}%` : ''}` : ''}
          </span>
        </div>

        <button type="button" onClick={skip} className="arrival-skip">
          <span>Skip 3D</span>
          <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
