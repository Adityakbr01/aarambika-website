import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bath,
  CalendarDays,
  Car,
  Check,
  DoorOpen,
  Leaf,
  MessageCircle,
} from 'lucide-react'
import { APPROACHES, FACILITIES, SITE, type ApproachId } from '../../../shared/content/site'
import { CHAPTERS } from '../../../shared/content/journey'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { usePrefersReducedMotion } from '../../../shared/hooks/useMotionPrefs'
import { journeyState, scrollToHash } from '../../../shared/lib/scroll'
import { cn } from '../../../shared/lib/utils'
import { AfterJourney } from '../components/AfterJourney'
import { CelebrationRail } from '../components/CelebrationRail'
import { HeroScene } from '../components/HeroScene'
import { JourneyPanel, ChapterMark } from '../components/JourneyPanel'
import JourneyVisual from '../components/JourneyVisual'
import { JourneySteps } from '../components/JourneySteps'
import { useJourneyScroll } from '../hooks/useJourneyScroll'
import type { DetailNote, JumpTo, SpaceFocus } from '../types'

const FACILITY_ICONS = {
  car: Car,
  door: DoorOpen,
  restroom: Bath,
  pergola: Leaf,
} as const

const VENUE_FACTS = [
  { label: 'Setting', value: SITE.location },
  { label: 'Capacity', value: 'Up to 400 guests, including dining' },
  { label: 'Character', value: 'Bali-inspired, open to the sky' },
] as const

const DETAIL_NOTES: DetailNote[] = [
  {
    n: '01',
    title: 'Water & stone',
    text: 'A tiered temple fountain and quiet pools bring sound and movement to the courtyards.',
  },
  {
    n: '02',
    title: 'Carved guardians',
    text: 'Hand-carved stone figures line stepping-stone paths through palms and bamboo.',
  },
  {
    n: '03',
    title: 'Lantern light',
    text: 'Warm lanterns and carved timber gates set a golden tone for evening arrivals.',
  },
  {
    n: '04',
    title: 'Living walls',
    text: 'Flowering vines and frangipani soften every edge, from the flower well to the pavilion.',
  },
]

const DINING_NOTES = [
  {
    title: 'Enclosed vegetarian kitchen',
    text: 'Dining is planned around an enclosed vegetarian kitchen, with menus discussed with our team.',
  },
  {
    title: 'Main Dining with the hall',
    text: 'Main Dining is included when you request the Grand Convention Hall, keeping meals close to your celebration.',
  },
  {
    title: 'Rooftop Dining',
    text: 'Rooftop Dining sits beneath the sky and is requested separately from the Rooftop Garden.',
  },
] as const

const SPACES: Record<
  SpaceFocus,
  {
    label: string
    tabHint: string
    name: string
    lead: string
    points: string[]
    to: string
    linkLabel: string
  }
> = {
  hall: {
    label: 'Convention Hall',
    tabHint: 'Indoors, under a tiled roof',
    name: 'Grand Convention Hall',
    lead: 'A steep tiled roof, tall arched openings and a columned veranda opening onto a planted forecourt.',
    points: [
      'Up to 400 guests, including dining',
      'Main Dining included with hall requests',
      'Concept elevation — not a measured drawing',
    ],
    to: '/spaces/hall',
    linkLabel: 'Explore the Grand Hall',
  },
  rooftop: {
    label: 'Rooftop Garden',
    tabHint: 'Open air, under the sky',
    name: 'Rooftop Garden Event Space',
    lead: 'An open-air garden above the hall, imagined for ceremonies, portraits and evenings under lantern light.',
    points: [
      'Open-air garden setting',
      'Rooftop Dining requested separately',
      'Capacity shared with your proposal',
    ],
    to: '/spaces/rooftop-garden',
    linkLabel: 'Explore the Rooftop Garden',
  },
}

export function HomePage() {
  usePageMeta('', SITE.description)
  const reducedMotion = usePrefersReducedMotion()
  const {
    activeStage,
    stageActive,
    diningDusk,
    sceneRefs,
    afterRef,
    railRef,
  } = useJourneyScroll(reducedMotion)

  const [spaceFocus, setSpaceFocus] = useState<SpaceFocus>('hall')
  const [approach, setApproach] = useState<ApproachId>('road')

  useEffect(() => {
    journeyState.spaceTarget = spaceFocus === 'rooftop' ? 1 : 0
  }, [spaceFocus])

  useEffect(() => {
    journeyState.entranceTarget = approach === 'lake' ? 1 : 0
  }, [approach])

  const jumpTo: JumpTo = (id) => (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    window.history.replaceState(null, '', id === 'top' ? '/' : `/#${id}`)
    scrollToHash(`#${id}`)
  }

  const sceneProps = (index: number, extra?: string) => ({
    id: CHAPTERS[index].id,
    ref: (node: HTMLElement | null) => {
      sceneRefs.current[index] = node
    },
    className: cn('journey-scene', `journey-scene--${CHAPTERS[index].id}`, extra),
  })

  const currentSpace = SPACES[spaceFocus]
  const currentApproach = APPROACHES.find((item) => item.id === approach) ?? APPROACHES[0]

  return (
    <>
      <section className={cn('journey', reducedMotion && 'is-reduced-motion')} aria-label="Aarambika — a journey through the venue">
        <div className="journey__stage" aria-hidden="true">
          <JourneyVisual
            active={stageActive && !reducedMotion}
            activeStage={activeStage}
            spaceFocus={spaceFocus}
            diningDusk={diningDusk}
            reducedMotion={reducedMotion}
          />
          {!reducedMotion && stageActive && <JourneySteps activeStage={activeStage} jumpTo={jumpTo} />}
        </div>

        <div className="journey__scenes">
          {/* 01 — Arrival */}
          <article {...sceneProps(0)}>
            <JourneyPanel active={activeStage === 0} reducedMotion={reducedMotion}>
              <HeroScene reducedMotion={reducedMotion} jumpTo={jumpTo} />
            </JourneyPanel>
          </article>

          {/* 02 — The Welcome */}
          <article {...sceneProps(1)}>
            <JourneyPanel active={activeStage === 1} reducedMotion={reducedMotion}>
              <div className="container scene-grid">
                <div className="scene-copy">
                  <ChapterMark index={1} label="The Welcome" />
                  <h2 className="scene-title">
                    Two ways in, <em>one sense of arrival.</em>
                  </h2>
                  <p className="scene-text">
                    Choose the approach that suits your guests. Each has its own character — and
                    its own verified pin, shared by our team once you enquire.
                  </p>
                  <div className="choice-row" role="group" aria-label="Choose an arrival approach">
                    {APPROACHES.map((item) => {
                      const isActive = approach === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={cn('choice', isActive && 'is-active')}
                          aria-pressed={isActive}
                          onClick={() => setApproach(item.id)}
                        >
                          <span className="choice__label">{item.label}</span>
                          <span className="choice__name">{item.name}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="choice-detail" aria-live="polite">
                    <p>{currentApproach.description}</p>
                  </div>
                  <div className="scene-actions">
                    <a href="#location" className="btn btn--champagne" onClick={jumpTo('location')}>
                      Find the approaches
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 03 — The Venue */}
          <article {...sceneProps(2)}>
            <JourneyPanel active={activeStage === 2} reducedMotion={reducedMotion}>
              <div className="container scene-grid">
                <div className="scene-copy">
                  <ChapterMark index={2} label="The Venue" />
                  <h2 className="scene-title">
                    Imagined as a <em>sanctuary.</em>
                  </h2>
                  <p className="scene-text">
                    Aarambika is conceived as a Bali-inspired convention hall and rooftop garden,
                    where carved stone, timber, water and planting frame the occasion.
                  </p>
                  <dl className="fact-list">
                    {VENUE_FACTS.map((fact) => (
                      <div className="fact" key={fact.label}>
                        <dt>{fact.label}</dt>
                        <dd>{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="fine-print">
                    Concept elevation · Not a measured architectural drawing · Capacity subject to
                    confirmation
                  </p>
                  <div className="scene-actions">
                    <Link to="/spaces/hall" className="btn btn--outline-light">
                      Explore the hall
                      <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 04 — Spaces */}
          <article {...sceneProps(3)}>
            <JourneyPanel active={activeStage === 3} reducedMotion={reducedMotion}>
              <div className="container scene-grid">
                <div className="scene-copy">
                  <ChapterMark index={3} label="Spaces" />
                  <h2 className="scene-title">
                    The space that fits <em>your day.</em>
                  </h2>
                  <div className="choice-row" role="group" aria-label="Choose a space to preview">
                    {(Object.keys(SPACES) as SpaceFocus[]).map((focus) => {
                      const isActive = spaceFocus === focus
                      return (
                        <button
                          key={focus}
                          type="button"
                          className={cn('choice', isActive && 'is-active')}
                          aria-pressed={isActive}
                          onClick={() => setSpaceFocus(focus)}
                        >
                          <span className="choice__label">{SPACES[focus].tabHint}</span>
                          <span className="choice__name">{SPACES[focus].label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="space-card" aria-live="polite">
                    <div className="space-card__head">
                      <h3 className="space-card__name">{currentSpace.name}</h3>
                      <span className="concept-tag concept-tag--inline">Concept visual</span>
                    </div>
                    <p className="space-card__lead">{currentSpace.lead}</p>
                    <ul className="tick-list">
                      {currentSpace.points.map((point) => (
                        <li key={point}>
                          <Check size={15} strokeWidth={1.8} aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                    <Link to={currentSpace.to} className="text-link">
                      {currentSpace.linkLabel}
                      <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 05 — Details */}
          <article {...sceneProps(4)}>
            <JourneyPanel active={activeStage === 4} reducedMotion={reducedMotion}>
              <div className="container scene-grid">
                <div className="scene-copy scene-copy--wide">
                  <ChapterMark index={4} label="Details" />
                  <h2 className="scene-title">
                    The small things, <em>imagined with care.</em>
                  </h2>
                  <ol className="note-grid">
                    {DETAIL_NOTES.map((note) => (
                      <li key={note.n} className="note-item">
                        <span className="note-item__n">{note.n}</span>
                        <h3 className="note-item__title">{note.title}</h3>
                        <p className="note-item__text">{note.text}</p>
                      </li>
                    ))}
                  </ol>
                  <p className="fine-print">Design direction from concept visuals · Final details confirmed on site</p>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 06 — Celebrations */}
          <article {...sceneProps(5)}>
            <JourneyPanel active={activeStage === 5} reducedMotion={reducedMotion}>
              <div className="container scene-grid scene-grid--rail">
                <div className="scene-head">
                  <div className="scene-head__copy">
                    <ChapterMark index={5} label="Celebrations" />
                    <h2 className="scene-title">
                      Occasions with <em>room to breathe.</em>
                    </h2>
                    <p className="scene-text">
                      A starting list of what Aarambika can hold. Share your occasion and our team
                      will shape the details with you.
                    </p>
                  </div>
                  <Link to="/celebrations" className="btn btn--outline-light btn--sm scene-head__link">
                    All celebrations
                    <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
                <CelebrationRail railRef={railRef} />
              </div>
            </JourneyPanel>
          </article>

          {/* 07 — Dining */}
          <article {...sceneProps(6)}>
            <JourneyPanel
              active={activeStage === 6}
              reducedMotion={reducedMotion}
              className={cn(diningDusk && 'is-dusk')}
            >
              <div className="container scene-grid">
                <div className="scene-copy">
                  <ChapterMark index={6} label="Dining" />
                  <h2 className="scene-title">
                    A table set <em>from day into dusk.</em>
                  </h2>
                  <p className="scene-text">
                    As the light changes, so does the pavilion — from a bright, planted terrace to a
                    warm evening room.
                  </p>
                  <ul className="dining-notes">
                    {DINING_NOTES.map((note) => (
                      <li key={note.title}>
                        <h3>{note.title}</h3>
                        <p>{note.text}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="scene-actions">
                    <Link to="/dining" className="btn btn--champagne">
                      Explore dining
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                    <span className="scene-note">
                      {diningDusk ? 'Evening at the pavilion' : 'Daylight at the pavilion'} · Concept visual
                    </span>
                  </div>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 08 — Facilities */}
          <article {...sceneProps(7)}>
            <JourneyPanel active={activeStage === 7} reducedMotion={reducedMotion}>
              <div className="container scene-grid">
                <div className="scene-copy scene-copy--wide">
                  <ChapterMark index={7} label="Facilities" />
                  <h2 className="scene-title">
                    Everything guests need, <em>quietly in place.</em>
                  </h2>
                  <ul className="facility-list">
                    {FACILITIES.map((facility) => {
                      const Icon = FACILITY_ICONS[facility.icon]
                      return (
                        <li key={facility.id} className="facility">
                          <span className="facility__icon" aria-hidden="true">
                            <Icon size={19} strokeWidth={1.4} />
                          </span>
                          <div className="facility__body">
                            <div className="facility__top">
                              <strong>{facility.name}</strong>
                              <em>{facility.summary}</em>
                            </div>
                            <p className="facility__detail">{facility.detail}</p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="scene-actions">
                    <Link to="/amenities" className="btn btn--outline-light">
                      All guest facilities
                      <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </JourneyPanel>
          </article>

          {/* 09 — Invitation */}
          <article {...sceneProps(8)}>
            <JourneyPanel active={activeStage === 8} reducedMotion={reducedMotion}>
              <div className="container scene-grid scene-grid--center">
                <div className="scene-copy scene-copy--center">
                  <ChapterMark index={8} label="Invitation" align="center" />
                  <h2 className="scene-title scene-title--xl">
                    Let’s begin <em>with your date.</em>
                  </h2>
                  <p className="scene-text scene-text--center">
                    Send a booking request or simply tell us what you have in mind. Our team will
                    call you to check your date and walk you through the spaces.
                  </p>
                  <div className="scene-actions scene-actions--center">
                    <Link to="/booking" state={{ source: 'home-invitation' }} className="btn btn--champagne">
                      <CalendarDays size={17} strokeWidth={1.5} aria-hidden="true" />
                      Plan your celebration
                    </Link>
                    <Link to="/enquire" state={{ source: 'home-invitation' }} className="btn btn--outline-light">
                      <MessageCircle size={17} strokeWidth={1.5} aria-hidden="true" />
                      Send an enquiry
                    </Link>
                  </div>
                  <p className="fine-print fine-print--center">
                    Submitting a request does not block a date. Images are concept visuals; exact
                    directions are shared after you enquire.
                  </p>
                  <a href="#gallery" className="hero__scroll invitation__scroll" onClick={jumpTo('gallery')}>
                    <ArrowDown size={15} strokeWidth={1.5} aria-hidden="true" />
                    Continue below the journey
                  </a>
                </div>
              </div>
            </JourneyPanel>
          </article>
        </div>
      </section>

      <AfterJourney afterRef={afterRef} />
    </>
  )
}
