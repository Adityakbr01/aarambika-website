import { gsap } from './gsap'

// Only run Shery on the fixed, decorative word spans. Keep the semantic
// heading and React-owned elements outside its character splitting.
export function revealWords(heading: HTMLElement) {
  const words = [...heading.querySelectorAll<HTMLElement>('[data-word]')]
  const original = words.map(word => word.textContent)
  let disposed = false
  let context: gsap.Context | undefined
  import('sheryjs/src/Effects.js').then(({ textAnimate }) => {
    if (disposed || !heading.isConnected || heading.getBoundingClientRect().bottom <= 0) return
    heading.setAttribute('data-splitting', '')
    try {
      context = gsap.context(() => {
        textAnimate('[data-splitting] [data-word]', { style: 2, multiplier: 0.045 })
      })
    } finally {
      heading.removeAttribute('data-splitting')
    }
  }).catch(() => { /* Static word spans stay readable if the chunk fails. */ })
  return () => {
    disposed = true
    context?.revert()
    words.forEach((word, i) => {
      word.textContent = original[i]
      word.classList.remove('sheryelem')
    })
  }
}
