import { useRef } from 'react'
import { gsap, useGSAP } from '../../../lib/gsap'
import { useMotionPrefs } from '../../../hooks/useMotionPrefs'

const WORDMARK_LETTERS = 'AARAMBIKA'.split('')

/**
 * Full-width layered architectural hero (zero side seams, zero roof slicing).
 * Exact stagger order: 1. Sky BG (#275BA7 -> #4C7ACE) -> 2. Wide Building -> 3. AARAMBIKA -> 4. Clouds.
 */
function LandingPage() {
  const sectionRef = useRef<HTMLElement>(null)
  const skyRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const cloudsBackWrapRef = useRef<HTMLDivElement>(null)
  const cloudsBackDriftRef = useRef<HTMLImageElement>(null)
  const textWrapRef = useRef<HTMLDivElement>(null)
  const eyebrowRef = useRef<HTMLParagraphElement>(null)
  const imageWrapRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const cloudsFrontWrapRef = useRef<HTMLDivElement>(null)
  const cloudsFrontDriftRef = useRef<HTMLImageElement>(null)
  const { reducedMotion } = useMotionPrefs()

  useGSAP(
    () => {
      if (reducedMotion) return

      const letters = gsap.utils.toArray<HTMLElement>('.hero-letter', sectionRef.current)

      // 1. BG -> 2. Image -> 3. Text -> 4. Clouds
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })

      tl.fromTo(
        skyRef.current,
        { autoAlpha: 0, filter: 'saturate(0.75)' },
        { autoAlpha: 1, filter: 'saturate(1)', duration: 0.9, ease: 'power2.out' },
        0,
      )
        .fromTo(
          haloRef.current,
          { autoAlpha: 0, scale: 0.92 },
          { autoAlpha: 1, scale: 1, duration: 1.15, ease: 'power2.out' },
          0.1,
        )
        .fromTo(
          imageRef.current,
          { autoAlpha: 0, y: 58, scale: 1.025 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 1.35, ease: 'expo.out' },
          0.3,
        )
        .fromTo(
          letters,
          { autoAlpha: 0, yPercent: 52 },
          {
            autoAlpha: 1,
            yPercent: 0,
            duration: 1.0,
            stagger: 0.045,
            ease: 'power4.out',
          },
          0.85,
        )
        .fromTo(
          eyebrowRef.current,
          { autoAlpha: 0, y: -12 },
          { autoAlpha: 1, y: 0, duration: 0.85, ease: 'power2.out' },
          1.12,
        )
        .fromTo(
          cloudsBackWrapRef.current,
          { autoAlpha: 0, xPercent: -5, y: 12 },
          { autoAlpha: 0.86, xPercent: 0, y: 0, duration: 1.5, ease: 'power2.out' },
          1.22,
        )
        .fromTo(
          cloudsFrontWrapRef.current,
          { autoAlpha: 0, xPercent: 4, y: 18 },
          { autoAlpha: 0.58, xPercent: 0, y: 0, duration: 1.6, ease: 'power2.out' },
          1.4,
        )

      // Ambient drifting sky clouds
      gsap.to(cloudsBackDriftRef.current, {
        xPercent: 4,
        duration: 18,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      })
      gsap.to(cloudsFrontDriftRef.current, {
        xPercent: -5,
        duration: 24,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      })

      // Multi-depth scroll parallax
      const stBase = {
        trigger: sectionRef.current,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.9,
      }

      gsap.to(cloudsBackWrapRef.current, { yPercent: -10, ease: 'none', scrollTrigger: stBase })
      gsap.to(textWrapRef.current, { yPercent: -28, ease: 'none', scrollTrigger: stBase })
      gsap.to(imageWrapRef.current, {
        yPercent: 4,
        scale: 1.02,
        ease: 'none',
        scrollTrigger: stBase,
      })
      gsap.to(cloudsFrontWrapRef.current, {
        yPercent: -30,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: stBase,
      })
    },
    {
      scope: sectionRef,
      dependencies: [reducedMotion],
      revertOnUpdate: true,
    },
  )

  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative h-[138svh] w-full bg-[#275BA7]"
      aria-label="Aarambika hero"
    >
      <div className="sticky top-0 isolate flex h-svh w-full flex-col justify-end overflow-hidden bg-[#275BA7]">
        {/* 1 — Sky background gradient (#275BA7 -> #4C7ACE) */}
        <div
          ref={skyRef}
          aria-hidden="true"
          className="absolute inset-0 z-0 bg-linear-to-b from-[#275BA7] to-[#4C7ACE] will-change-[opacity,filter]"
        />

        {/* Soft sunlit horizon glow */}
        <div
          ref={haloRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[16%] z-[1] h-[58%] bg-[radial-gradient(62%_70%_at_52%_82%,rgba(255,244,224,0.38),rgba(135,177,224,0.1)_52%,transparent_76%)] will-change-transform"
        />

        {/* Quiet location eyebrow */}
        <p
          ref={eyebrowRef}
          style={{ color: 'rgba(248, 245, 238, 0.9)' }}
          className="pointer-events-none absolute inset-x-0 top-[4.5%] z-[15] text-center text-[10.5px] font-medium tracking-[0.38em] uppercase [font-family:var(--font-ui)] [text-shadow:0_2px_12px_rgba(9,28,58,0.45)] sm:text-[11.5px]"
        >
          Bengaluru · Karnataka
        </p>

        {/* 4a — Back cloud layer (behind wordmark & building) */}
        <div
          ref={cloudsBackWrapRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[4%] z-[5] flex justify-center will-change-[transform,opacity]"
        >
          <img
            ref={cloudsBackDriftRef}
            src="/images/clouds-back.png"
            alt=""
            draggable={false}
            className="h-auto w-[112%] max-w-none select-none object-contain opacity-95 will-change-transform"
          />
        </div>

        {/* 3 — Giant AARAMBIKA display wordmark (behind roof peak; explicit ivory overrides unlayered h1 inherit) */}
        <div
          ref={textWrapRef}
          className="pointer-events-none absolute inset-x-0 top-[7%] z-10 flex justify-center overflow-hidden px-3 select-none will-change-transform sm:top-[6%]"
        >
          <h1
            style={{ color: '#F8F5EE' }}
            className="flex items-baseline justify-center whitespace-nowrap text-[clamp(3rem,13.4vw,13.5rem)] leading-[0.9] font-normal tracking-[0.04em] uppercase [font-family:var(--font-display)] [text-shadow:0_14px_48px_rgba(9,28,58,0.34)]"
            aria-label="Aarambika"
          >
            {WORDMARK_LETTERS.map((char, idx) => (
              <span
                key={`${char}-${idx}`}
                className="hero-letter inline-block will-change-[transform,opacity]"
              >
                {char}
              </span>
            ))}
          </h1>
        </div>

        {/* Ground depth anchor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[18] h-[14svh] bg-linear-to-t from-[#16211B] via-[#1F2D24]/65 to-transparent"
        />

        {/* 2 — Extended edge-to-edge building cutout (zero side seams, zero roof slicing) */}
        <div
          ref={imageWrapRef}
          className="relative z-20 flex w-full items-end justify-center will-change-transform"
        >
          <img
            ref={imageRef}
            src="/images/withoutSkyHero-wide.png"
            alt="Concept visual of the Aarambika Bali-inspired convention hall framed by tropical gardens."
            width={2024}
            height={756}
            draggable={false}
            className="block h-auto w-full min-w-full max-w-none select-none object-contain object-bottom will-change-[transform,opacity]"
          />
        </div>

        {/* 4b — Subtle wispy foreground mist along lower horizon */}
        <div
          ref={cloudsFrontWrapRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-6%] z-30 flex justify-center will-change-[transform,opacity]"
        >
          <img
            ref={cloudsFrontDriftRef}
            src="/images/clouds-front.png"
            alt=""
            draggable={false}
            className="h-auto w-[124%] max-w-none select-none object-contain opacity-90 will-change-transform"
          />
        </div>

        {/* Discreet concept badge */}
        <span className="pointer-events-none absolute bottom-4 left-5 z-40 rounded-sm border border-[#F8F5EE]/22 bg-[#07160F]/55 px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.2em] text-[#F8F5EE]/90 uppercase backdrop-blur-sm">
          Concept visual
        </span>
      </div>
    </section>
  )
}

export default LandingPage
