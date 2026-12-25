import clsx from 'clsx'
import styles from './GardenReveal.module.css'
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
    <div className={styles.gardenCurtain} data-determinate={isDeterminate} inert={!loading}>
      <div className={clsx(styles.gardenCurtainDoor, styles.gardenCurtainDoorLeft)} aria-hidden="true" />
      <div className={clsx(styles.gardenCurtainDoor, styles.gardenCurtainDoorRight)} aria-hidden="true" />
      <div className={styles.gardenCurtainFrame} aria-hidden="true">
        <span className={clsx(styles.gcCorner, styles.gcTl)} />
        <span className={clsx(styles.gcCorner, styles.gcTr)} />
        <span className={clsx(styles.gcCorner, styles.gcBl)} />
        <span className={clsx(styles.gcCorner, styles.gcBr)} />
      </div>

      <div className={styles.gardenCurtainInner}>
        <span className={styles.gardenCurtainSpacer} aria-hidden="true" />

        <div className={styles.arrivalTitle}>
          <svg className={styles.arrivalCrest} viewBox="0 0 120 136" fill="none" aria-hidden="true">
            <path
              className={clsx(styles.crestStroke, styles.crestGable)}
              pathLength="100"
              d="M14 48 L60 12 L106 48"
              stroke="var(--champagne)"
              strokeWidth="0.7"
            />
            <path
              className={clsx(styles.crestStroke, styles.crestOuter)}
              pathLength="100"
              d="M28 118 V66 C28 48.327 42.327 34 60 34 C77.673 34 92 48.327 92 66 V118"
              stroke="var(--ivory)"
              strokeWidth="0.95"
            />
            <path
              className={clsx(styles.crestStroke, styles.crestInner)}
              pathLength="100"
              d="M41 118 V70 C41 59.507 49.507 51 60 51 C70.493 51 79 59.507 79 70 V118"
              stroke="var(--champagne)"
              strokeWidth="0.85"
            />
            <line
              className={clsx(styles.crestStroke, styles.crestSeam)}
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
              className={styles.crestLotus}
              pathLength="100"
              d="M60 72 C55.2 82.2 55.2 92.6 60 101.5 C64.8 92.6 64.8 82.2 60 72 Z"
              fill="var(--champagne)"
              fillOpacity="0.1"
              stroke="var(--champagne-soft)"
              strokeWidth="0.95"
            />
            <line
              className={clsx(styles.crestStroke, styles.crestBase)}
              pathLength="100"
              x1="12"
              y1="118"
              x2="108"
              y2="118"
              stroke="var(--champagne)"
              strokeWidth="0.8"
            />
          </svg>

          <div className={styles.arrivalName} aria-hidden="true">
            <span>Aarambika</span>
          </div>
          <p className={styles.arrivalPlace}>Bengaluru, Karnataka</p>

          <div className={styles.arrivalProgress}>
            <div className={styles.arrivalLine} aria-hidden="true">
              <span
                className={styles.arrivalLineFill}
                style={isDeterminate ? { transform: `scaleX(${pct / 100})` } : undefined}
              />
            </div>
            <div className={styles.arrivalMeta}>
              <span className={styles.arrivalStatus}>{statusLabel}</span>
              {isDeterminate && <span className={styles.arrivalPct}>{pct}%</span>}
            </div>
          </div>

          <span className="sr-only" role="status">
            {loading ? `${statusLabel}${isDeterminate ? `, ${pct}%` : ''}` : ''}
          </span>
        </div>

        <button type="button" onClick={skip} className={styles.arrivalSkip}>
          <span>Skip 3D</span>
          <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
