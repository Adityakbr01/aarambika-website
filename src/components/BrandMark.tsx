import clsx from 'clsx'
import styles from './BrandMark.module.css'
/** Provisional typographic wordmark, geometric arch-lotus monogram and rotating estate seal. */

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={clsx(styles.brandMark, className)}>
      <svg
        width="30"
        height="34"
        viewBox="0 0 30 34"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="brand-mark__icon"
      >
        <path
          d="M5 31V15C5 9.477 9.477 5 15 5C20.523 5 25 9.477 25 15V31"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <path
          d="M9.5 31V16.5C9.5 13.462 11.962 11 15 11C18.038 11 20.5 13.462 20.5 16.5V31"
          stroke="#C9A96E"
          strokeWidth="1.1"
        />
        <path d="M15 2V5M15 17C13.6 20 13.6 23.2 15 26C16.4 23.2 16.4 20 15 17Z" stroke="#C9A96E" strokeWidth="1.1" />
        <line x1="2" y1="31" x2="28" y2="31" stroke="currentColor" strokeWidth="1.1" />
      </svg>
      <span className={styles.brandMarkText}>
        <span className={styles.brandMarkName}>Aarambika</span>
        <span className={styles.brandMarkSub}>Bengaluru</span>
      </span>
    </span>
  )
}

export function EstateSeal({ className = '' }: { className?: string }) {
  return (
    <div className={`estate-seal ${className}`} aria-hidden="true">
      <svg viewBox="0 0 140 140" className="estate-seal__ring">
        <defs>
          <path
            id="aarambika-seal-path"
            d="M 70,70 m -52,0 a 52,52 0 1,1 104,0 a 52,52 0 1,1 -104,0"
          />
        </defs>
        <text fill="currentColor" fontSize="8.8" fontWeight="500" letterSpacing="2.8">
          <textPath href="#aarambika-seal-path">
            AARAMBIKA · BENGALURU · KARNATAKA ·
          </textPath>
        </text>
      </svg>
      <svg width="26" height="30" viewBox="0 0 30 34" fill="none" className="estate-seal__center">
        <path
          d="M5 31V15C5 9.477 9.477 5 15 5C20.523 5 25 9.477 25 15V31"
          stroke="currentColor"
          strokeWidth="1.15"
        />
        <path d="M15 13C13.1 17 13.1 21 15 24.5C16.9 21 16.9 17 15 13Z" stroke="currentColor" strokeWidth="1.1" />
        <line x1="2" y1="31" x2="28" y2="31" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    </div>
  )
}
