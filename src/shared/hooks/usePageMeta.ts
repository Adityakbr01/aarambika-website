import { useEffect } from 'react'
import { SITE } from '../content/site'

/** Keeps the document title and meta description in step with the current page. */
export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title
      ? `${title} — ${SITE.name}`
      : `${SITE.name} — Convention Hall & Rooftop Garden in Bengaluru`
    if (description) {
      const tag = document.querySelector('meta[name="description"]')
      if (tag) tag.setAttribute('content', description)
    }
  }, [title, description])
}
