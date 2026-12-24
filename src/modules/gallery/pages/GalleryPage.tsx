import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { GalleryGrid } from '../components/GalleryGrid'

export function GalleryPage() {
  usePageMeta(
    'Gallery',
    'Concept visuals of Aarambika: the convention hall, arrival gate, gardens, water features and dining pavilion in Bengaluru.',
  )

  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title={
          <>
            A first look at <em>Aarambika.</em>
          </>
        }
        intro="Concept visuals created to share the design direction and atmosphere of the venue — from the arrival gate to the dining pavilion at dusk."
        image="/images/arrival-gate.jpg"
        imageAlt="Carved Balinese arrival gate with warm lanterns at dusk"
        focus="50% 46%"
      />

      <section className="section section--ivory gallery-page">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">Concept visuals</p>
            <h2 className="section__title">
              The direction, <em>before the doors open.</em>
            </h2>
            <p className="section__lead">
              Every image here is a concept visual, not final photography of the completed venue.
              Approved photography and renders will replace them as the project progresses.
            </p>
          </Reveal>
          <GalleryGrid showFilters />
        </div>
      </section>

      <CtaBand
        eyebrow="See it in person"
        title={
          <>
            Pictures start the story. <em>A visit completes it.</em>
          </>
        }
        text="Join us for a venue preview, or send a booking request and our team will call you to check your date."
        image="/images/buddha-fountain.jpg"
        secondaryState={{ message: "I’d like to arrange a visit to Aarambika.", source: 'gallery' }}
      />
    </>
  )
}
