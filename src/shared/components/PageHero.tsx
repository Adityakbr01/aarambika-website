import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

interface PageHeroProps {
  eyebrow: string
  title: ReactNode
  intro?: string
  image?: string
  imageAlt?: string
  /** Focus point for the background crop. */
  focus?: string
  tone?: 'image' | 'forest'
  size?: 'default' | 'compact'
  children?: ReactNode
}

/** Shared inner-page masthead: concept image backdrop, chapter eyebrow and display title. */
export function PageHero({
  eyebrow,
  title,
  intro,
  image,
  imageAlt = '',
  focus = '50% 50%',
  tone = 'image',
  size = 'default',
  children,
}: PageHeroProps) {
  return (
    <section className={cn('page-hero', tone === 'forest' && 'page-hero--forest', size === 'compact' && 'page-hero--compact')}>
      {image && (
        <div className="page-hero__media" aria-hidden="true">
          <img src={image} alt={imageAlt} style={{ objectPosition: focus }} draggable={false} />
        </div>
      )}
      {tone === 'forest' && <div className="page-hero__pattern" aria-hidden="true" />}
      <div className="page-hero__scrim" aria-hidden="true" />
      <div className="container page-hero__inner">
        <div className="page-hero__copy">
          <p className="eyebrow eyebrow--light">{eyebrow}</p>
          <h1 className="page-hero__title">{title}</h1>
          {intro && <p className="page-hero__intro">{intro}</p>}
          {children && <div className="page-hero__actions">{children}</div>}
        </div>
        {image && <p className="page-hero__tag">Concept visual</p>}
      </div>
    </section>
  )
}
