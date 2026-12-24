import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// Registered once for the whole app. Import gsap/ScrollTrigger/useGSAP from here, never directly.
gsap.registerPlugin(useGSAP, ScrollTrigger)
gsap.defaults({ ease: 'power2.out', duration: 0.6 })

export { gsap, ScrollTrigger, useGSAP }
