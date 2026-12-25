import { useLayoutEffect, type RefObject } from 'react'
import { animate, stagger } from 'animejs'
import { SplitText } from '../../../lib/gsap'

const targets = [
  'h2', 'p', 'figure', '[data-actions]', '[data-room-visual]', '[data-occasion-image]',
  '[data-link]:not([data-actions] *)', '[data-btn]:not([data-actions] *)',
  '[data-sequence]', '#venue > a', '#invitation > [data-frame]', '[data-tile] > :is(img, svg)',
].join(',')

// Observe individual elements so stacked mobile sections and horizontal cards
// reveal as they enter view. No hidden CSS state survives a failed animation.
export function useSectionReveals(root: RefObject<HTMLElement | null>, reduced: boolean) {
  useLayoutEffect(() => {
    const page = root.current
    if (!page?.hasAttribute('data-journey') || reduced || !window.IntersectionObserver) return
    const active = new Map<Element, () => void>()

    function reveal(el: Element) {
      if (el.hasAttribute('data-sequence')) {
        const items = Array.from(el.children)
        const sequence = animate(items, {
          opacity: [0, 1], y: [16, 0], duration: 580, delay: stagger(65), ease: 'out(3)',
          onComplete: () => active.get(el)?.(),
        })
        active.set(el, () => {
          active.delete(el)
          sequence.revert()
        })
        return
      }
      const heading = el.matches('h2')
      const photo = el.matches('figure, [data-frame], [data-occasion-image], [data-tile] > :is(img, svg)')
      const split = heading ? SplitText.create(el, { type: 'lines', mask: 'lines' }) : null
      const items = split?.lines ?? (el.hasAttribute('data-actions') ? [...el.children] : [el])
      const animations = items.map((item, index) => item.animate(
        heading ? [{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }]
          : photo ? [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }]
          : [{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }],
        {
          duration: heading || photo ? 900 : 680,
          delay: index * 95 + (heading || photo ? 0 : el.matches('p') ? 80 : 150),
          easing: 'cubic-bezier(.22, 1, .36, 1)',
          fill: 'backwards',
        },
      ))
      const finish = () => {
        if (!active.delete(el)) return
        animations.forEach(animation => animation.cancel())
        split?.revert()
      }
      active.set(el, finish)
      Promise.allSettled(animations.map(animation => animation.finished)).then(finish)
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const el = entry.target
        observer.unobserve(el)
        if (entry.boundingClientRect.top < 0 || el.contains(document.activeElement)) continue
        reveal(el)
      }
    })
    const finishAll = () => active.forEach(finish => finish())
    let width = page.clientWidth
    const onResize = () => {
      // Mobile address bar changes viewport height during normal scrolling.
      if (page.clientWidth === width) return
      width = page.clientWidth
      finishAll()
    }
    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof Element)) return
      const target = event.target.closest<HTMLElement>(targets)
      const sequence = event.target.closest('[data-sequence]')
      if (sequence) {
        observer.unobserve(sequence)
        active.get(sequence)?.()
      }
      if (target) {
        observer.unobserve(target)
        active.get(target)?.()
      }
    }
    const elements = page.querySelectorAll<HTMLElement>('main > section:not([data-hero]) :is(' + targets + ')')
    elements.forEach(el => {
      if (!el.closest('dialog, [hidden]')) observer.observe(el)
    })
    window.addEventListener('resize', onResize)
    document.fonts.addEventListener('loadingdone', finishAll)
    page.addEventListener('focusin', onFocus)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      document.fonts.removeEventListener('loadingdone', finishAll)
      page.removeEventListener('focusin', onFocus)
      finishAll()
    }
  }, [root, reduced])
}
