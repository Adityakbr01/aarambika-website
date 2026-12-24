import { useEffect, useState } from 'react'

export function useMotionPrefs() {
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(max-width: 820px)').matches
  })

  useEffect(() => {
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mqMobile = window.matchMedia('(max-width: 820px)')
    const onReduce = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    const onMobile = (e: MediaQueryListEvent) => setIsMobile(e.matches)

    mqReduce.addEventListener('change', onReduce)
    mqMobile.addEventListener('change', onMobile)
    return () => {
      mqReduce.removeEventListener('change', onReduce)
      mqMobile.removeEventListener('change', onMobile)
    }
  }, [])

  return { reducedMotion, isMobile }
}
