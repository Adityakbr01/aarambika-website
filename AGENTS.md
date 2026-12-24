# Aarambika — AI Agent Guide

This file is the operating memory for anyone (human or AI) working on this repository.
Read it fully before changing code, copy, visuals or data.

## Read first

1. `docs/PROJECT_MEMORY.md` — the brief, content rules, scene map, unresolved facts and decisions.
2. `docs/Aarambika-3D-Scroll-Developer-Guide-v3.pdf` — the 16-page client handoff specification.
3. `src/content/site.ts` and `src/content/journey.ts` — the single sources of truth for public copy, events, areas, FAQs, gallery and scenes.

If a request conflicts with the handoff PDF or with the content guardrails below, flag the conflict instead of silently inventing a fact.

## The project in one paragraph

**Aarambika** is a premium, Bali-inspired convention hall and rooftop garden in Bengaluru. The website is one continuous, cinematic, scroll-driven journey: outside the hall at first light, through the gate, into the hall, up to the rooftop garden, through the dining pavilion and gardens, and out to an evening invitation. The experience must feel original, luxurious and highly interactive — not a template with stacked sections. The reference site `https://nahdat1.vercel.app/` is inspiration for pacing and editorial restraint only. Never copy its copy, assets or exact layouts.

## Stack and commands

- **Package manager:** pnpm only (Node 26, pnpm 12). Do not add npm/yarn lockfiles.
- **App:** Vite 8 + React 19 + TypeScript + React Router 8 + Tailwind CSS v4 (**Tailwind-first for all CSS — see the strict styling rule below**).
- **Motion / 3D:** GSAP + ScrollTrigger + `@gsap/react`, Lenis smooth scrolling, Three.js, `@react-three/fiber`, `@react-three/drei`.
- **Icons / type:** `lucide-react`, self-hosted Cormorant Garamond and Manrope via `@fontsource-variable/*`.
- **API:** None in the current home-only build. Booking/enquiry forms, server middleware, validation and inner-page modules were removed on request; the owner is rebuilding them.

```bash
pnpm dev       # Vite dev server (home page only)
pnpm build     # tsc -b && vite build
pnpm preview   # Vite preview
pnpm lint      # oxlint
```

## Styling rule — Tailwind CSS v4 only (strict, non-negotiable)

**Every piece of CSS written in this repo MUST use the Tailwind CSS v4 system.** Do not introduce a new `.css` file, plain CSS selector, BEM block or CSS module for any new component, section, page or animation. This rule overrides any earlier note in this file or in docs that describes separate stylesheet files (e.g. `src/shared/styles/*.css`, module-level `reveal.css`) — those files are legacy only and must not be extended.

- **Write styles as Tailwind utilities** directly in JSX `className` (layout, spacing, type, colour, borders, radius, shadows, transitions, `group-*`, `peer-*`, `before:`/`after:`, `data-[...]:`, `aria-*:`, responsive `sm:/md:/lg:`, dark/state variants, arbitrary values like `w-[min(92vw,920px)]`). Compose repeated utility sets with a small React component or `cn()` helper rather than a CSS class.
- **Tokens live in `@theme` inside `src/index.css`** (Tailwind v4 CSS-first config, no `tailwind.config.js`). Define brand tokens once there, e.g. `--color-forest: #122b22; --color-forest-deep: #07160f; --color-ivory: #f8f5ee; --color-champagne: #c9a96e; --color-champagne-soft: #e6d3ae; --color-terracotta: #b8734b; --font-display: …; --font-ui: …`, then use `bg-forest`, `text-champagne`, `font-display`, etc. Never hardcode hex colours in components; use the tokens.
- **Allowed plain CSS only in these narrow exceptions**, and always inside `src/index.css` (never a separate file): Tailwind v4 entry `@import "tailwindcss";`, `@theme` tokens, `@keyframes` referenced via `animate-[...]`, `@custom-variant` / `@utility` definitions for reusable primitives, `@layer base` resets/element defaults, and third-party overrides that cannot be expressed as utilities (e.g. Lenis/GSAP classes). Anything else must be a utility.
- **No inline `style={{ ... }}`** except genuinely dynamic runtime values computed in JS (GSAP-controlled transforms, measured sizes, progress percentages). Static visual values must not be inline styles.
- **No new CSS files, no `<style>` tags, no styled-components/emotion, no raw CSS in components.** If an existing legacy CSS file already covers an element you are touching, migrate that element to Tailwind utilities as part of the change where practical instead of adding more CSS to the file.
- **Motion styling** uses GSAP (see GSAP conventions) plus Tailwind `transition-*`/`duration-*`/`ease-*` utilities; do not add bespoke CSS transition blocks in stylesheets.
- **Review check:** before finishing any UI task, confirm `git diff --name-only` shows no newly created `.css` files and that added styling is Tailwind utilities + `@theme` tokens in `src/index.css`.

## Non-negotiable content rules

These come from the handoff PDF. When in doubt, omit the claim or mark it pending; never fill a gap with plausible-sounding marketing copy.

- **No invented venue facts.** Address, phone, email, map pins, prices, hours, social links, brochure links, approvals and policies are not supplied. Do not publish placeholders. Exact directions are shared by the team after an enquiry.
- **Location:** "Bengaluru, Karnataka" is safe. Do not publish "BSK 6th Stage", the site name on a concept render, or any specific pin/address until verified.
- **Capacities:**
  - Grand Convention Hall: **up to 400 guests including dining** — a single combined figure. Never add dining seats to 400 or call it hall-only seating. Always treat it as subject to confirmation.
  - Rooftop Garden (120), Main Dining (90/sitting) and Rooftop Dining (100/sitting) figures are **private until the client verifies the conflict**. Do not put 120, 90 or 100 in public UI, meta tags or structured data.
  - Pergola / Gazebo: **15 guests** may be shown.
  - Never sum area capacities. One guest estimate is collected per request.
- **Events:** the list in `src/shared/content/site.ts` is a launch draft (Wedding Ceremony, Reception, Wedding & Reception [multi-day], Birthday Celebration, Corporate Gathering, Engagement). Only approved events should remain at launch. `dateMode` drives the form.
- **Visuals:** every supplied image is a **concept visual / render**, not final approved photography. Show a discreet "Concept visual" label on gallery images and image cards. Do not add invented architectural claims to captions. The hero opening uses the concept elevation until the approved model/render set arrives.
- **3D honesty:** the scrolling WebGL stage is a cinematic image-plane journey built from the supplied concept images. It is not a measured architectural model. Do not call it an accurate virtual tour. Swap in the approved GLB only when the client provides it.
- **Forms collect requests only.** No payment, login, multi-step questionnaire, live availability or automatic date reservation. Never say a date is available or blocked. Success copy:
  - Booking: "We received your request and will call to check your date."
  - Enquiry: "Thank you. Our team will call you back."
- **No public phone/email yet.** Contact happens through `/booking` and `/enquire`.
- **Reviews:** no genuine guest stories exist yet. Keep the pre-opening "Be among the first to visit." block; do not fabricate testimonials.

## Experience and accessibility rules

- Build the readable HTML page first; the 3D canvas is an enhancement behind it. Every section, link and form must work with WebGL disabled.
- **One canvas** for the home journey. Keep headings, copy, links, forms and captions in normal HTML. Clicks and scroll pass through the canvas.
- **Scroll is the only clock.** Camera, scene cross-fades and pinned motion follow scroll position and reverse on upward scroll. No timed autoplay between scenes.
- Keep the horizon level. Use short moves or stills on narrow phones. On `prefers-reduced-motion`, disable camera travel, parallax, pinned travel and intro motion; show stills plus all content and actions.
- Pause rendering when the journey is off-screen or a form page is open. If WebGL fails, show the matching still backdrop without jumping the page.
- Only controls that are visible/active should receive keyboard focus or taps. Do not hide interactive content behind `opacity: 0` alone.
- Header: logo left; centre `Spaces`, `Celebrations`, `Dining`, `Gallery`, `Location`; right `Enquiry` and filled `Booking`. Phones get a menu and a bottom action bar with the same two actions. Hide the bottom bar inside `/booking` and `/enquire`.
- Anchor jumps go straight to a scene's settled view and stop below the header; they must not replay the whole journey.
- Forms are single-screen, preserve typed values on error, validate again on the server, keep names/numbers/messages out of URLs (use router state, not query strings), and prevent double submits.

## Design system

| Token | Value | Use |
| --- | --- | --- |
| `--ivory` | `#F8F5EE` | Light sections, form pages |
| `--forest` | `#122B22` | Primary dark, buttons, footer |
| `--forest-deep` | `#07160F` | Canvas / cinematic night |
| `--champagne` | `#C9A96E` | Rules, accents, eyebrow text, focus |
| `--terracotta` | `#B8734B` | Rare warm accent |
| `--ink` | `#18241F` | Body text on light |
| `--moss` | `#2E4A3B` | Secondary dark green |

- Headings: **Cormorant Garamond** (light/regular, tight leading, italic accents). Controls/body: **Manrope** (small, wide-tracked uppercase for labels; 15–17px body).
- Use generous negative space, fine rules, numbered chapters, a rotating circular seal, carved/arch motifs and restrained gold linework.
- Avoid generic AI-looking UI: no purple/blue gradients, neon glows, glassmorphism overload, emoji labels, rounded-everything cards, stock SaaS hero layouts, or gratuitous pill clusters.
- Motion should feel calm and expensive: long easing, soft masks, letter/word reveals, slow image scale, sparse particles. Beauty and contrast come first; nothing should strobe or bounce.

## Architecture map

The app is module-based. Each feature owns its components, pages, hooks, API client and types under
`src/modules/<module>/` with an `index.ts` public surface. Shared code (app shell, chrome, content,
libs, styles) lives in `src/shared/`. Currently only `src/modules/home/` exists; the owner will
rebuild the other feature modules.

```
src/
  main.tsx                 Entry, fonts, styles
  index.css                Tailwind v4 entry + shared style imports
  shared/
    App.tsx                Router + global chrome (Shell, ScrollManager, home-only route)
    components/            Header, footer, mobile bar, brand/seal, Reveal, SiteReveal (opening
                           arch-curtain reveal), CtaBand
    content/               site.ts (facts, events, areas, gallery, FAQs) + journey.ts (scenes)
    hooks/                 useSmoothScroll (Lenis + GSAP ticker), useMotionPrefs, usePageMeta
    lib/                   gsap.ts (single registration), scroll.ts (journey state + hash), utils.ts
    styles/                base, chrome, journey, gallery-faq, pages, reveal
  modules/
    home/                  pages/HomePage, components (Hero, JourneyPanel/Canvas/Visual, Steps,
                           CelebrationRail, AfterJourney, GalleryGrid + Lightbox, FaqAccordion),
                           hooks/useJourneyScroll, types
public/images/             Cropped/optimised concept visuals used by the site
docs/                      Project memory + handoff PDF
artifacts/, uploads/       Ignored raw source material; do not link from the app
```

Home links to `/booking`, `/enquire`, `/spaces/*`, `/gallery`, `/faq`, `/about`, etc. are kept as
targets for the modules the owner will build; until those routes exist the router redirects
unknown paths to `/`.

GSAP conventions: register plugins once in `src/shared/lib/gsap.ts`; animate inside `useGSAP` with
a scope so tweens revert on unmount; use `gsap.matchMedia` for reduced motion; prefer transforms and
`autoAlpha`; no GSDevTools in production.

## Rules for edits

- **CSS: Tailwind CSS v4 utilities only — never add a new `.css` file or plain CSS selectors; see “Styling rule — Tailwind CSS v4 only (strict)” above.** This is enforced for every new/modified UI.
- Keep copy, capacities, events, areas and gallery metadata in `src/shared/content/*`; do not hardcode business facts across components.
- Forms/server validators will be rebuilt by the owner; when they are, keep one shared validator for client and server. The server accepts/rejects; it never books inventory.
- When events change, keep the home celebration rail and any future booking dropdown driven by the same `EVENTS` array.
- Do not commit `data/`, `.env`, raw `artifacts/` or `uploads/`.
- Keep `docs/PROJECT_MEMORY.md` and the "Current state / gaps" section below up to date whenever facts, routes or architecture change.

## Current state / known gaps

- **Current scope (updated 24 Dec 2026):** on owner request the site is stripped to only the opening `SiteReveal` animation (`src/shared/App.tsx` renders nothing else). The home page, every module, header/footer/mobile bar, content data, non-reveal stylesheets, local API and page imagery have been removed; the owner is rebuilding the site from scratch and will reuse the reveal component. `SiteReveal` targets `.site-header` and `.app-main` for the optional blur/scale pull when those elements exist.
- **Awaiting client:** approved GLB/site plan, final logo/wordmark, verified addresses and map pins, phone/email/social/brochure/policy links, approved event list and date modes, final capacities and dining seats, approved FAQ answers, privacy policy sign-off, real photography/render set, production database/notification pipeline and hosting target.
- The wordmark and favicon are provisional typographic marks created for this build.
- The opening reveal (`SiteReveal` in `Shell`) is a fixed SVG overlay: a forest-deep curtain with an arch hole that opens at bottom-centre, echoes around it, then expands to the full viewport while `.site-header` and `.app-main` pull from blur/scale to sharp (desktop only). It locks scroll (`html.is-revealing` + Lenis stop), plays once per full page load, unmounts on completion and refreshes ScrollTrigger; it is skipped for `prefers-reduced-motion` and hash deep-links (`/#...`).
- Home links to removed routes (`/booking`, `/enquire`, `/spaces/*`, `/gallery`, `/faq`, `/about`, `/contact`, `/privacy`) are kept as wiring targets; the router redirects unknown paths to `/` until those modules return.

## Definition of done before handoff

- `pnpm lint` and `pnpm build` pass.
- No private capacity figures (120 / 90 / 100) appear in public copy or metadata.
- Keyboard-only and reduced-motion journeys reach every section and both forms.
- Scroll down, stop mid-scene, reverse, jump via every nav anchor, open and close the gallery lightbox and FAQ rows, resize, and switch mobile/desktop layouts.
- Booking: test single vs multi-day, past/reversed dates, event switch date clearing, area inclusion, zero guests, duplicate click, offline retry and successful persistence. Enquiry keeps the event calendar untouched.
- Every image has meaningful alt text and a "Concept visual" label where applicable.
- Confirm no placeholder links, invented addresses/phone numbers or unverified claims remain.
