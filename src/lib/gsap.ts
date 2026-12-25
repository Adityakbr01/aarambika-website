import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// Registered once for the whole app. Import gsap/ScrollTrigger/useGSAP from here, never directly.
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)
gsap.defaults({ ease: 'power2.out', duration: 0.6 })

export { SplitText, gsap, ScrollTrigger, useGSAP }
