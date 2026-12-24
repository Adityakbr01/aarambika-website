import { CHAPTERS } from '../../../shared/content/journey'
import { cn } from '../../../shared/lib/utils'
import type { JumpTo } from '../types'

interface JourneyStepsProps {
  activeStage: number
  jumpTo: JumpTo
}

/** Fixed chapter rail on the right edge; every dot jumps straight to that scene's settled view. */
export function JourneySteps({ activeStage, jumpTo }: JourneyStepsProps) {
  return (
    <nav className="journey-steps" aria-label="Journey chapters">
      <ol className="journey-steps__list">
        {CHAPTERS.map((chapter, index) => {
          const active = index === activeStage
          return (
            <li key={chapter.id}>
              <a
                href={`#${chapter.id}`}
                className={cn('journey-steps__item', active && 'is-active')}
                aria-current={active ? 'location' : undefined}
                onClick={jumpTo(chapter.id)}
              >
                <span className="journey-steps__label">{chapter.label}</span>
                <span className="journey-steps__num">{chapter.number}</span>
                <span className="journey-steps__dot" aria-hidden="true" />
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
