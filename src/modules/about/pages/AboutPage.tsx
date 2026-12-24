import { Link } from 'react-router'
import { ArrowUpRight, Leaf, ShieldCheck, Sparkles } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { RotatingSeal } from '../../../shared/components/Brand'
import { SITE, VISIT_MESSAGE } from '../../../shared/content/site'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

const PRINCIPLES = [
  {
    icon: Leaf,
    title: 'Close to nature',
    text: 'Water, stone, timber and planting are treated as part of the celebration — not decoration added later. Every concept visual leans on that calm, green atmosphere.',
  },
  {
    icon: Sparkles,
    title: 'Room to gather',
    text: 'A hall imagined for grand evenings and a rooftop garden for open-sky moments, with dining planned alongside — so guests can move through the day naturally.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest beginnings',
    text: 'This website shows concept visuals and shares only what is confirmed. Details still being finalised are marked as such or left for our team to explain when we speak.',
  },
]

export function AboutPage() {
  usePageMeta(
    'Our story',
    'Aarambika is a Bali-inspired convention hall and rooftop garden in Bengaluru, imagined as a place where celebrations sit close to nature.',
  )

  return (
    <>
      <PageHero
        eyebrow="Our story"
        title={
          <>
            A beginning, <em>in nature.</em>
          </>
        }
        intro="Aarambika is imagined as a Bali-inspired convention hall and rooftop garden in Bengaluru — a venue where celebrations sit close to carved stone, still water and greenery."
        image="/images/hall-elevation.jpg"
        imageAlt="Concept elevation of the Aarambika convention hall with a steep tiled roof and columned veranda"
        focus="52% 48%"
      />

      <section className="section section--ivory about-story">
        <div className="container about-story__grid">
          <Reveal className="about-story__copy">
            <p className="eyebrow">The idea</p>
            <h2 className="section__title">
              The name speaks of <em>beginnings.</em>
            </h2>
            <p className="section__lead">
              Aarambika takes its name from the idea of a start — the first note of a celebration,
              the first step through a gate, the first evening under a roof that feels like a
              sanctuary.
            </p>
            <p>
              The design direction draws on Balinese courtyards and garden temples: steep tiled
              roofs, carved timber gates, lantern light, tiered stone fountains and planted paths
              that slow you down before the occasion begins.
            </p>
            <p>
              In {SITE.location}, the venue is being prepared for weddings, receptions and
              milestones. The hall and the rooftop garden offer two distinct atmospheres within one
              address — indoors beneath a tiled roof, and open-air under the sky.
            </p>
            <div className="about-story__actions">
              <Link to="/spaces" className="btn btn--forest">
                Explore the spaces
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link to="/gallery" className="btn btn--ghost">
                See concept visuals
              </Link>
            </div>
          </Reveal>

          <Reveal className="about-story__side" delay={120}>
            <div className="about-story__card">
              <RotatingSeal tone="dark" className="about-story__seal" />
              <p className="about-story__quote">
                “Where nature celebrates with you.”
              </p>
              <p className="about-story__quote-note">
                The idea behind every space at Aarambika — a setting that feels alive, calm and
                generous.
              </p>
            </div>
            <div className="about-story__card about-story__card--note">
              <p className="eyebrow">A note on visuals</p>
              <p>
                Every image on this website is a concept visual created to share the design
                direction. Final photography and approved renders will replace them as the venue is
                completed.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section section--forest about-principles">
        <div className="container">
          <Reveal className="section__head section__head--center">
            <p className="eyebrow eyebrow--light">What guides us</p>
            <h2 className="section__title section__title--light">
              Three ideas, <em>held quietly.</em>
            </h2>
          </Reveal>
          <div className="feature-grid">
            {PRINCIPLES.map((item, index) => {
              const Icon = item.icon
              return (
                <Reveal key={item.title} delay={index * 110} className="feature-card">
                  <span className="feature-card__icon" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.3} />
                  </span>
                  <h3 className="feature-card__title">{item.title}</h3>
                  <p className="feature-card__text">{item.text}</p>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <section className="section section--ivory about-prepare">
        <div className="container about-prepare__inner">
          <Reveal className="about-prepare__copy">
            <p className="eyebrow">While we prepare</p>
            <h2 className="section__title">
              The first celebrations are <em>taking shape.</em>
            </h2>
            <p className="section__lead">
              Aarambika is opening its doors to its first celebrations. Some details — final
              capacities, approved photography and exact directions — are still being confirmed
              with our team. We’d rather share those in conversation than publish a guess.
            </p>
            <div className="about-prepare__actions">
              <Link
                to="/enquire"
                state={{ message: VISIT_MESSAGE, source: 'about' }}
                className="btn btn--forest"
              >
                Request a venue visit
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link to="/faq" className="btn btn--ghost">
                Read common questions
              </Link>
            </div>
          </Reveal>
          <Reveal className="about-prepare__media" delay={120}>
            <figure className="media-frame">
              <img
                src="/images/garden-statues.jpg"
                alt="Carved stone statues along a stepping-stone path in a lush tropical garden"
                loading="lazy"
                decoding="async"
              />
              <figcaption>
                <span className="concept-tag">Concept visual</span>
                A path of stillness — carved guardians along the garden walk.
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="Meet the venue"
        title={
          <>
            Come see the beginning <em>for yourself.</em>
          </>
        }
        text="Join us for a venue preview by appointment, or send a booking request and our team will call you to check your date."
        image="/images/arrival-gate.jpg"
        secondaryState={{ message: VISIT_MESSAGE, source: 'about-cta' }}
      />
    </>
  )
}
