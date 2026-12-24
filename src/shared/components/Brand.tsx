import { Link } from 'react-router'
import { cn } from '../lib/utils'

interface BrandProps {
  tone?: 'light' | 'dark'
  compact?: boolean
  className?: string
  onClick?: () => void
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={cn('brand-mark', className)}
      viewBox="0 0 44 52"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 3.5c8.8 5.2 14 12.6 14 21.9V46H8V25.4C8 16.1 13.2 8.7 22 3.5Z" stroke="currentColor" strokeWidth="1.1" />
      <path d="M22 11.5c5.1 3.7 8 8.7 8 14.8V42h-16V26.3c0-6.1 2.9-11.1 8-14.8Z" stroke="currentColor" strokeWidth="0.9" opacity="0.75" />
      <path d="M22 19.5c2.5 3.2 4 6.5 4 10V40h-8V29.5c0-3.5 1.5-6.8 4-10Z" fill="currentColor" opacity="0.9" />
      <path d="M4 46h36M15 46v-4.5M29 46v-4.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="22" cy="3.2" r="1.5" fill="currentColor" />
    </svg>
  )
}

export function Brand({ tone = 'light', compact = false, className, onClick }: BrandProps) {
  return (
    <Link
      to="/"
      className={cn('brand', `brand--${tone}`, compact && 'brand--compact', className)}
      aria-label="Aarambika — home"
      onClick={onClick}
    >
      <BrandMark className="brand__mark" />
      <span className="brand__text">
        <span className="brand__name">Aarambika</span>
        {!compact && <span className="brand__tag">Convention Hall · Rooftop Garden</span>}
      </span>
    </Link>
  )
}

export function RotatingSeal({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <div className={cn('seal', `seal--${tone}`, className)} aria-hidden="true">
      <svg viewBox="0 0 160 160" className="seal__ring">
        <defs>
          <path id="seal-circle" d="M 80,80 m -61,0 a 61,61 0 1,1 122,0 a 61,61 0 1,1 -122,0" />
        </defs>
        <text>
          <textPath href="#seal-circle" startOffset="0%">
            AARAMBIKA · WHERE NATURE CELEBRATES · AARAMBIKA · BENGALURU ·
          </textPath>
        </text>
      </svg>
      <span className="seal__center">
        <BrandMark />
      </span>
    </div>
  )
}
