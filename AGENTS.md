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
- **App:** Vite 8 + React 19 + TypeScript + React Router 8 + Tailwind CSS v4 (utilities available; most bespoke styling lives in `src/shared/styles/` and is imported from `src/index.css`).
- **Motion / 3D:** GSAP + ScrollTrigger + `@gsap/react`, Lenis smooth scrolling, Three.js, `@react-three/fiber`, `@react-three/drei`.
- **Icons / type:** `lucide-react`, self-hosted Cormorant Garamond and Manrope via `@fontsource-variable/*`.
- **API:** Vite middleware plugin in `src/server/` for `/api/booking-requests` and `/api/enquiries`, reusing `src/shared/lib/validation.ts`, with JSON persistence in `data/` (gitignored).

```bash
pnpm dev       # Vite dev server with the API middleware
pnpm build     # tsc -b && vite build
pnpm preview   # Vite preview with the API middleware
pnpm lint      # oxlint
```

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
libs, styles) lives in `src/shared/`, and the local API lives in `src/server/`.

```
src/
  main.tsx                 Entry, fonts, styles
  index.css                Tailwind v4 entry + shared style imports
  shared/
    App.tsx                Router + global chrome (Shell, ScrollManager, routes)
    components/            Header, footer, mobile bar, brand/seal, Reveal, PageHero, CtaBand
    content/               site.ts (facts, events, areas, gallery, FAQs) + journey.ts (scenes)
    hooks/                 useSmoothScroll (Lenis + GSAP ticker), useMotionPrefs, usePageMeta
    lib/                   gsap.ts (single registration), scroll.ts (journey state + hash),
                           validation.ts (client + server), api.ts, utils.ts
    styles/                base, chrome, journey, gallery-faq, forms, pages
  modules/
    home/                  pages/HomePage, components (Hero, JourneyPanel/Canvas/Visual, Steps,
                           CelebrationRail, AfterJourney), hooks/useJourneyScroll, types
    gallery/               GalleryGrid + Lightbox, GalleryPage
    faq/                   FaqAccordion, FaqPage
    booking/               BookingPage, form hook, API client, aside + success
    enquiry/               EnquirePage, form hook, API client, aside + success
    about/, spaces/, celebrations/, dining/, amenities/, contact/, legal/
                           content.ts + SpaceCard for spaces; Pages for the rest
  server/
    apiPlugin.ts           Vite dev/preview middleware mounted at /api/*
    handler.ts             JSON routing, shared validation, persistence, dedupe
public/images/             Cropped/optimised concept visuals used by the site
data/                      Runtime request inbox (gitignored, never commit)
docs/                      Project memory + handoff PDF
artifacts/, uploads/       Ignored raw source material; do not link from the app
```

GSAP conventions: register plugins once in `src/shared/lib/gsap.ts`; animate inside `useGSAP` with
a scope so tweens revert on unmount; use `gsap.matchMedia` for reduced motion; prefer transforms and
`autoAlpha`; no GSDevTools in production.

## Rules for edits

- Keep copy, capacities, events, areas and gallery metadata in `src/shared/content/*`; do not hardcode business facts across components.
- Reuse one `validateBookingRequest` / `validateEnquiryRequest` for client and server. Server accepts/rejects; it never books inventory.
- When events change, update both the celebration row and booking dropdown from the same `EVENTS` array.
- Do not commit `data/`, `.env`, raw `artifacts/` or `uploads/`.
- Keep `docs/PROJECT_MEMORY.md` and the "Current state / gaps" section below up to date whenever facts, routes or architecture change.

## Current state / known gaps

- Launch-ready foundation: pnpm dependency set, design system, single-canvas image-plane 3D journey, fallback stills, all home scenes, inner pages, lightbox gallery, FAQ accordion, booking/enquiry forms and local API persistence.
- **Awaiting client:** approved GLB/site plan, final logo/wordmark, verified addresses and map pins, phone/email/social/brochure/policy links, approved event list and date modes, final capacities and dining seats, approved FAQ answers, privacy policy sign-off, real photography/render set, production database/notification pipeline and hosting target.
- The wordmark and favicon are provisional typographic marks created for this build.
- API persistence is local JSON via Vite middleware. A static-only host will not run it; production needs a Node/serverless deployment plus durable storage and a staff notification channel.

## Definition of done before handoff

- `pnpm lint` and `pnpm build` pass.
- No private capacity figures (120 / 90 / 100) appear in public copy or metadata.
- Keyboard-only and reduced-motion journeys reach every section and both forms.
- Scroll down, stop mid-scene, reverse, jump via every nav anchor, open and close the gallery lightbox and FAQ rows, resize, and switch mobile/desktop layouts.
- Booking: test single vs multi-day, past/reversed dates, event switch date clearing, area inclusion, zero guests, duplicate click, offline retry and successful persistence. Enquiry keeps the event calendar untouched.
- Every image has meaningful alt text and a "Concept visual" label where applicable.
- Confirm no placeholder links, invented addresses/phone numbers or unverified claims remain.
