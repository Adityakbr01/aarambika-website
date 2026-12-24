import { Link } from 'react-router'
import { PageHero } from '../../../shared/components/PageHero'
import { Reveal } from '../../../shared/components/Reveal'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

export function PrivacyPage() {
  usePageMeta(
    'Privacy notice',
    'How Aarambika collects, uses and stores the details you share through the booking and enquiry forms.',
  )

  return (
    <>
      <PageHero
        eyebrow="Privacy notice"
        tone="forest"
        size="compact"
        title={
          <>
            Your details, <em>handled with care.</em>
          </>
        }
        intro="A plain-language summary of what we collect through this website, why we collect it and how it is used."
      />

      <section className="section section--ivory prose-page">
        <div className="container prose-page__inner">
          <Reveal variant="mask">
            <div className="prose">
              <p className="prose__lead">
                This notice explains how information shared through the Aarambika website is handled.
                It is being finalised with the venue’s team, and a signed policy will replace this
                summary before launch.
              </p>

              <h2>What we collect</h2>
              <ul>
                <li>
                  <strong>Booking requests:</strong> your full name, phone number, optional email
                  address, optional city or area, the occasion, your preferred date or dates, the
                  spaces you select and an approximate guest count.
                </li>
                <li>
                  <strong>Enquiries:</strong> your full name, phone number and message.
                </li>
                <li>
                  A short source label (for example, which page the request came from) and a random
                  request key used to prevent accidental duplicate submissions.
                </li>
              </ul>

              <h2>What we do not collect</h2>
              <ul>
                <li>No payment details — this website never asks for payment.</li>
                <li>
                  No account or login details — there are no accounts on this website.
                </li>
                <li>
                  Your name, phone number and message are never placed in the web address or shared
                  in a URL.
                </li>
              </ul>

              <h2>How it is used</h2>
              <p>
                The details you share are used only to respond to your request: to call you back,
                check availability for your preferred date and discuss your celebration. We do not
                sell your information, and we do not use it for advertising.
              </p>

              <h2>Where it is stored</h2>
              <p>
                Submitted requests are stored in the website’s private request inbox so the venue
                team can follow up. Access is limited to the team handling enquiries. The production
                storage and notification arrangements will be described in the signed policy.
              </p>

              <h2>Your choices</h2>
              <p>
                You can ask us to correct or remove the details you shared by sending an enquiry
                through the <Link to="/enquire">enquiry form</Link> and mentioning your request. You
                can also ask to know what we hold about you.
              </p>

              <h2>Concept visuals and third-party content</h2>
              <p>
                Images on this website are concept visuals served from this site. We do not use
                advertising trackers or sell data to third parties. If analytics are introduced in
                future, this notice will be updated first.
              </p>

              <h2>Questions about this notice</h2>
              <p>
                If anything here is unclear, send us a message through the{' '}
                <Link to="/contact">contact page</Link> or the{' '}
                <Link to="/enquire">enquiry form</Link> and our team will help.
              </p>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
