import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { CtaBand } from '../../../shared/components/CtaBand'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { VISIT_MESSAGE } from '../../../shared/content/site'
import { FaqAccordion } from '../components/FaqAccordion'

export function FaqPage() {
  usePageMeta(
    'Questions',
    'Answers about guest capacity, vegetarian dining, parking, venue visits and booking requests at Aarambika in Bengaluru.',
  )

  return (
    <>
      <PageHero
        eyebrow="Questions"
        tone="forest"
        size="compact"
        title={
          <>
            Good to know, <em>before you ask.</em>
          </>
        }
        intro="A few things visitors often want to know. If your question isn’t here, send it across and our team will call you back."
      />

      <section className="section section--ivory faq-page">
        <div className="container faq-page__grid">
          <Reveal className="faq-page__intro">
            <p className="eyebrow">At a glance</p>
            <h2 className="section__title">
              Honest answers, <em>as things stand.</em>
            </h2>
            <p className="section__lead">
              Aarambika is being prepared for its first celebrations. Some details are still being
              finalised with our team, and we’ll only share what is confirmed.
            </p>
            <p className="faq-page__note">
              Still unsure about something? Ask us directly — we’d rather answer properly than guess.
            </p>
          </Reveal>
          <Reveal className="faq-page__list" delay={120}>
            <FaqAccordion />
          </Reveal>
        </div>
      </section>

      <CtaBand
        eyebrow="Didn’t find your answer?"
        title={
          <>
            Ask us anything. <em>We’ll call you back.</em>
          </>
        }
        text="Send a short message with your question or request a venue visit. Our team will get in touch to help you plan."
        image="/images/temple-fountain.jpg"
        secondaryState={{ message: VISIT_MESSAGE, source: 'faq-page' }}
      />
    </>
  )
}
