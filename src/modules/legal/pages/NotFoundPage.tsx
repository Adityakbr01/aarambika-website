import { Link } from 'react-router'
import { ArrowLeft, ArrowUpRight, CalendarDays, MessageCircle } from 'lucide-react'
import { PageHero } from '../../../shared/components/PageHero'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'

const QUICK_LINKS = [
  { label: 'Spaces', to: '/spaces' },
  { label: 'Celebrations', to: '/celebrations' },
  { label: 'Dining', to: '/dining' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Guest facilities', to: '/amenities' },
  { label: 'Questions', to: '/faq' },
  { label: 'Our story', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

export function NotFoundPage() {
  usePageMeta('Page not found')

  return (
    <>
      <PageHero
        eyebrow="404"
        tone="forest"
        title={
          <>
            This path isn’t <em>on the map.</em>
          </>
        }
        intro="The page you were looking for may have moved or never existed. Let’s get you back to somewhere familiar."
      >
        <Link to="/" className="btn btn--champagne">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/booking" className="btn btn--outline-light">
          <CalendarDays size={16} strokeWidth={1.5} aria-hidden="true" />
          Plan your celebration
        </Link>
        <Link to="/enquire" className="btn btn--outline-light">
          <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
          Send an enquiry
        </Link>
      </PageHero>

      <section className="section section--ivory not-found">
        <div className="container">
          <p className="eyebrow">Popular places</p>
          <h2 className="section__title section__title--sm">
            Try one of <em>these.</em>
          </h2>
          <div className="not-found__links">
            {QUICK_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="not-found__link">
                {link.label}
                <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
