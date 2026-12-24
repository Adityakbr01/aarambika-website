# Aarambika — Project Memory

Last updated: 24 December 2026  
Primary sources: client brief in the project chat, supplied concept images, `docs/Aarambika-3D-Scroll-Developer-Guide-v3.pdf` (AG Solutions handoff, 16 pages) and observation of `https://nahdat1.vercel.app/`.

## 1. Client brief

Build a premium, luxurious, highly interactive website for **Aarambika**, a Bali-themed convention hall and rooftop garden in Bengaluru. The site must not feel like a normal template with static sections. It should feel like virtually entering Aarambika: walking through the entrance, exploring the architecture, discovering the convention hall, seeing event setups, exploring the property, and ending with an invitation to enquire or book.

Required qualities:

- Fully interactive 3D scroll-based experience with cinematic camera movement.
- Seamless transitions, scroll-triggered reveals, depth, parallax and immersive full-screen visuals.
- Creative image/text reveals, elegant hover interactions, luxurious Bali-inspired aesthetics.
- Premium typography, colour and spacing; responsive and performance-optimised.
- Engaging enquiry and booking experience.
- Use the supplied Aarambika reference images creatively.
- Develop an original concept; the reference site is only inspiration.
- Quality, creativity and user experience come before speed.

## 2. What the reference site teaches us

`nahdat1.vercel.app` is a long, scroll-choreographed editorial story rather than an ordinary real-estate page. Useful observations:

- Oversized thin serif display type, small wide-tracked uppercase labels, quiet fixed chrome and a circular seal.
- Long sticky scenes: image pans, day/night comparison, hotspots, a horizontal card sequence, a route/map sequence, layered cloud transitions and a full-bleed video element.
- Copy is sparse and paced; each scroll stop reveals one idea; sections overlap and blend instead of hard-cutting.
- Motion is driven by scroll position (GSAP ScrollTrigger + Lenis-style smooth scroll), not autoplay.
- Strong art direction: restrained palette, generous negative space, grain/vignette, thin lines.

We intentionally **do not** copy its layout, copy, assets, Mediterranean theme or exact components. Aarambika's identity is its own: Bali-inspired warmth, forest green/ivory/champagne, carved stone and water, an architectural scroll journey that feels like walking through the property.

## 3. Handoff specification — distilled

### Page structure

- Header: logo left; centre `Spaces`, `Celebrations`, `Dining`, `Gallery`, `Location`; right `Enquiry` + filled `Booking`. Phones: menu + bottom bar with Booking/Enquiry.
- Anchors: Spaces → scene 05, Celebrations → 07, Dining → 08, Gallery → 10, Location → 11. Jumps go to the settled view, not a replay of earlier motion.
- One full-screen canvas behind normal HTML content. Text/links/forms stay accessible; canvas does not block clicks/swipes.
- Forms open at `/booking` and `/enquire`; drawing pauses while a form is open; browser Back restores the previous view. Bottom bar hidden inside forms.
- Inner pages: `/about`, `/spaces/hall`, `/spaces/rooftop-garden`, `/celebrations`, `/dining`, plus supporting `/amenities`, `/gallery`, `/faq`, `/contact`. Start with photo/text; end with Booking/Enquiry.
- No login, multi-step questionnaire, automatic reservation or payment. The website collects requests; staff follow up by phone.

### Scene structure in the PDF (starting points, tune on devices)

| # | Scene | Travel | Intent |
| --- | --- | --- | --- |
| 00/01 | Opening / Notice | — | Usable first frame, lightweight hero image, optional dated notice `Planning a celebration? Ask about a venue preview.` + Request a Visit. |
| 02 | Hero | 120vh | Sunrise above the roof; `Where Nature Celebrates With You`; `A Bali-inspired convention hall and rooftop garden in Bengaluru.`; Booking + Enquiry; descend toward elevation. |
| 03 | Entrances | 90vh | `Two entrances. One warm welcome.` Selectors `80 Feet Road` and `Lake & Temple View`; switch camera view without changing scroll; directions use that gate's verified pin; exit inside the planted path. |
| 04 | Venue facts | 80vh | `Plan your day at a glance.` 30-foot ceiling, two green rooms, parking for 100 cars. View Amenities. |
| 05 | Explore spaces | 160vh | Hall 0–45% (move to entrance, dissolve inside, turn to stage, lift to ceiling); Roof garden 45–85% (return outside, follow roof edge, settle at rooftop eye level); 85–100% return to overview. View Hall / View Rooftop / Explore in 3D (only with a real model), Booking/Enquiry. |
| 06 | Design details | 110vh | Closer to fountain → murals → planting → bonsai/pergola, captions at pauses; View Garden Photos. Only approved features. |
| 07 | Celebrations | pinned | `What brings you together?` Horizontal row of occasion cards; travel = row width minus container width; Plan This Event preselects event. One card = no pin. Mobile: swipe + snap + arrows. |
| 08 | Dining | 90vh | Move to planted dining edge, guest eye level, turn to counter; `Gather around the table` + enclosed vegetarian kitchen; hold camera for last third while daylight blends to evening. Explore Dining, Ask About Catering. No dining limit until resolved. |
| 09 | Guest facilities | 70vh | Overhead overview with Parking, Green Rooms, Common Restrooms, Pergola markers + matching text buttons. No promised overnight stays. View All Amenities. |
| 10 | Gallery | normal flow | Fade 3D into an approved photo; `Take a closer look.` Category tabs, labelled architectural renders, full-screen viewer with caption/count/Prev/Next/Close; optional virtual tour only when panoramas exist. |
| 11 | Getting here | normal flow | Two approach cards with verified pins; no placeholder locations or unverified drive times; Request a Visit opens Enquiry prefill; mobile text directions before any embedded map. |
| 12 | Preview/reviews | normal flow | Pre-opening: dusk still, `Be among the first to visit.`, Request a Visit. After opening: genuine approved stories only, manual Prev/Next, no autoplay; hide if none. |
| 13 | FAQ | normal flow | `Before you visit.` Covers guest limits, vegetarian food, parking, visiting, checking a date. Tap row reveals answer; keyboard accessible; All Questions, Ask Our Team, Booking under date answer. |
| 14 | Final invitation | 70vh | Return to hero angle at dusk; hold after halfway; `Have a date in mind?` + `Share your preferred date and our team will call you.`; Booking then Enquiry. |
| 15 | Footer | scroll over frame | Dark green footer over frozen evening frame; wordmark; Venue, Plan, Contact groups; policy links only when approved; Back to Top restores daylight without replaying loading. |

### Motion definitions

- **Hold:** camera stops while the visitor reads.
- **Pin:** visible panel stays while scrolling continues.
- **Scene end:** content scrolls away normally.
- Camera and look-at target move together; horizon level; reverse on upward scroll; no autoplay.
- Use one controller for the shared camera. Recalculate after fonts/media load and resize. Clean up triggers/listeners on route change. Stop rendering when still/off-screen.

### Mobile + accessibility

- Build normal reading experience first. Short camera moves or stills on phones, especially portrait. Keep subject in frame. No pinned text taller than the screen. Large tap targets; reserve room for bottom action bar.
- `prefers-reduced-motion`: no pinned travel, parallax or camera movement. Present the same sequence as labelled images, headings and links. Both forms and all spaces reachable with WebGL off.
- Load exterior first; defer heavy interiors; reuse one canvas; pause off-screen; discard unused heavy assets.

### Forms specification

**Booking `/booking`** — one form for every event. 8 fields for single-day, 9 for multi-day. Asterisk marks required.

1. Full Name* — text, name autocomplete, accepts initials/spaces/local scripts, reject blank.
2. Email Address — optional; validate format; error `Please check your email address`.
3. Phone Number* — tel keypad, `+91` default prefix, allow international and spaces; staff call this number.
4. Address — optional multiline; hint `Area, city and PIN code`; customer address, not venue.
5. Event Type* — dropdown, initial `Select an event`; approved options; preselect from Plan This Event but editable.
6. Event date(s)* — single: Event Date; multi-day: Start Date + End Date. End must be later than start; dates before today in Bengaluru blocked. Before event selection show `Choose an event to see the date options.` Keep valid first date when switching; clear end when switching to single; request new end if invalid.
7. Select Areas* — five labelled checkboxes; one or more; chosen dates apply to all selected areas; show selections above submit. Copy: `Select all the spaces you would like for your event.` Count e.g. `2 areas selected` + names. Empty: `Choose at least one area.`
8. Approximate Guests* — positive whole number; hint example `150`; for multi-day ask for largest number expected at one time. Staff confirm suitable space.

Layout: desktop pairs name/email, phone/address; Event Type full width; date row; area choices; guest count. Mobile stacks in that order. Show `Your date is subject to availability` above `Send Booking Request`.

**Areas and public capacity rules**

| Area | Internal figure | Public handling |
| --- | --- | --- |
| Grand Convention Hall | 400 guests **including dining** (combined) | May show "Up to 400 guests, including dining", subject to confirmation. Never add dining seats to 400; never call it hall-only seating. |
| Main Dining Area | 90 diners per sitting (pending confirmation) | If hall is selected, show `Included with Hall` and auto-associate. **Do not publish 90.** |
| Rooftop Garden Event Space | 120 guests (pending confirmation) | **Do not publish 120.** Show "Capacity on request". |
| Rooftop Dining Area | 100 diners per sitting (pending; correction does not identify which dining area) | **Do not publish 100.** Separate option so both can be requested. |
| Pergola / Gazebo Seating Area | 15 guests | May show 15. Optional request. Standalone rental only if management enables it. |

- Never sum capacities. Example: Wedding 14–15 Feb with Hall + Main Dining applies both areas to both days, one guest estimate, dining can be served in sittings.
- Area interaction: label toggles checkbox; venue page can preselect an area; keep other options visible.

**Enquiry `/enquire`** — exactly three fields: Full name, Mobile number, Your message (required multiline; example `Can I visit the rooftop garden this Saturday?`). Send Enquiry. No separate visit date, email or topic field. Prefills (visit, catering, directions, FAQ) go into the editable message. Keep names/numbers/messages out of URLs.

**Automatic context + submission**

- Save all selected area IDs with the same request. Use final dropdown event value. 
- Show short privacy notice + link. Validate in browser and on server. 
- POST `/api/booking-requests` or `/api/enquiries`. Errors appear below the field, typed answers retained, duplicate submits prevented.
- Booking response: `We received your request and will call to check your date.` Enquiry response: `Thank you. Our team will call you back.`
- Save request type, timestamp and source in staff inbox. Neither form blocks a date.
- Calendar view (admin, future): dates across top, areas down side; statuses Available, On Hold, Booked, Blocked, Check with Team; customer names private. Until simultaneous-use rules are confirmed, assume one exclusive booking for the property per date. Never silently drop a conflicting area. Confirmation must lock/recheck all areas and reserve all-or-none.

**Mobile + launch tests from the PDF**

- Scroll 02→05 slowly, stop midway, reverse; camera reverses. Jump Dining ↔ Spaces; text/camera/controls agree.
- Cards: test 1, 3, 7 occasions; one card never pins; last card fully visible before release; test reverse, zoom, keyboard, resize.
- Submit each form once, then missing fields, invalid contacts, past/reversed dates, switching event types, zero guests, offline retry, double-tap; verify one record per success; visit enquiry leaves calendar unchanged.
- Handover needs approved 3D source/export, named cameras, phone/desktop fallbacks, editable copy, verified map links, approved claims list and both forms demonstrated on Android + iPhone.

## 4. What has been supplied vs. what is still missing

**Supplied**

- Client brief; reference URL; handoff PDF (copy saved in `docs/`).
- Seven raw concept images (`artifacts/image1.jpeg` … `image7.jpeg`, ignored by git) showing:
  1. Dining pavilion, daytime and dusk stacked (`image1`) — thatched roof, buffet counter, warm mural, lush planted edge, EVEN AREA sign.
  2. Balinese arrival gate at dusk with warm lanterns and a couple walking (`image2`), sideways in raw file.
  3. Carved stone statues in a tropical water garden (`image3`), screenshot with UI overlays.
  4. Mossy Buddha-head water feature (`image4`), screenshot with UI overlays and "AI modified" label.
  5. Flower-draped stone well (`image5`), screenshot with UI overlays.
  6. Tiered carved temple fountain beside a Balinese courtyard pool (`image6`), screenshot with UI overlays.
  7. Convention hall 3D elevation (`image7`) titled "3D ELEVATION - CONVENTION HALL", with a title strip naming BSK 6th Stage and Sumadhura Ventures/Alcove. Only the render area is used; the site name/title strip is not published as venue fact.

**Processed assets (committed under `public/images/`)**

| File | Source | Crop / treatment | Intended use |
| --- | --- | --- | --- |
| `hall-elevation.jpg` | image7 | Border + title strip removed | Hero, venue facts, hall/rooftop scene, gallery, inner pages |
| `arrival-gate.jpg` | image2 | Rotated upright, gentle edge crop | Entrance scene, gallery, location page |
| `dining-day.jpg` | image1 top | Phone UI/black bars removed | Dining scene day layer, gallery |
| `dining-dusk.jpg` | image1 bottom | Same framing as day | Dining scene evening blend, gallery |
| `garden-statues.jpg` | image3 top | UI icons + bottom sheet removed | Details scene, gallery, rooftop fallback/visual |
| `buddha-fountain.jpg` | image4 | UI arrows/labels removed | Gallery, design details |
| `flower-well.jpg` | image5 | UI icons removed | Gallery, details card |
| `temple-fountain.jpg` | image6 | UI + borders removed | Details scene, dining fallback, gallery |

**Missing / awaiting the client — do not fabricate**

- Approved architectural model, site plan or measured 3D export.
- Final logo/wordmark and brand guidelines (current wordmark/favicon are provisional typographic marks).
- Verified street address for each gate and each gate's map pin / directions link.
- Phone number, email, social links, brochure link, cancellation/refund/privacy policy approvals.
- Approved event list and each event's Single Day / Multiple Days mode.
- Final capacities: hall seating vs. combined 400; rooftop garden; both dining areas; pergola standalone rental permission; simultaneous booking rules.
- Approved FAQ answers, real photography/render set (with labels and fallback images), testimonials after opening.
- Production persistence, staff notification (email/WhatsApp/CRM), hosting/deployment target and analytics preferences.

## 5. Design direction chosen for this build

**Concept name:** *Aarambika — A Beginning in the Green.*  
**Feeling:** arriving at a private Balinese estate at first light; carved stone, frangipani, still water, brass light, deep forest shade and a slow, confident reveal.

- **Palette:** warm ivory `#F8F5EE`, forest `#122B22`, deep forest `#07160F`, champagne `#C9A96E`, moss `#2E4A3B`, ink `#18241F`, terracotta accent `#B8734B`.
- **Type:** Cormorant Garamond for display/headings (large, light, tight, selective italic); Manrope for body, labels and controls. Self-hosted variable fonts.
- **Signature motifs:** numbered chapter marks, rotating circular seal (SVG text on a path), fine gold rules, window-arch shaped image masks, chapter progress rail, vertical "Scroll" cue, soft grain/vignette, restrained gold dust and slow petal drift in the WebGL layer.
- **Component style:** squared or gently arched, not pill-heavy; hairline borders; solid forest primary buttons with a sliding champagne underline/sheen; ghost buttons with arrow; editorial two-column compositions; image cards with slow scale and caption reveal.
- **Chrome:** thin announcement strip above a transparent header on the journey; header becomes ivory/solid after the journey or on inner pages; mobile menu is a full-height forest panel; mobile bottom action bar appears only on the home journey and inner content pages, never in forms.

**3D stage decision:** Because no approved model or accurate geometry exists, the immersive layer is a **single WebGL canvas rendering five concept-image depth stages** with a scroll-driven camera dolly, subtle parallax/pan, cross-fades, warm-to-dusk colour grading, gold dust/fronds and hover/pointer influence. The HTML panels sit above it with the full readable story. This achieves the cinematic scroll feeling honestly, stays fast on phones, and is isolated so an approved GLB can replace or augment the stage later.

## 6. Scene map implemented on the home page

| HTML id | Chapter | Backdrop stage | Core content | Actions |
| --- | --- | --- | --- | --- |
| `top` | 01 — Arrival | Hall elevation at dawn | `Where nature celebrates with you.` + subline | Booking, Enquiry, Explore Spaces, scroll cue |
| `entrances` | 02 — The Welcome | Arrival gate | `Two entrances. One warm welcome.` + selector `80 Feet Road` / `Lake & Temple View` | Ask for directions (Enquiry prefilled with gate) |
| `venue` | 03 — The Venue | Hall elevation lower/wide | `Plan your day at a glance.` + 30-ft ceiling, two green rooms, parking for 100 cars | View Amenities `/amenities` |
| `spaces` | 04 — Spaces | Hall elevation (Hall) / garden statues (Rooftop) — interactive switcher | `Two worlds. One address.` Tabbed detail for Grand Convention Hall / Rooftop Garden | View Hall, View Rooftop, Booking, Enquiry |
| `details` | 05 — Details | Temple fountain | `Considered in every corner.` Three vignettes: water courts, carved stone, tropical planting | Explore Gallery (anchor) |
| `celebrations` | 06 — Celebrations | Dining dusk (soft overlay) | `What brings you together?` Horizontal card rail (desktop scroll-linked, mobile swipe) | Plan This Event → Booking preselected |
| `dining` | 07 — Dining | Dining day → dining dusk by local scroll | `Gather around the table.` + enclosed vegetarian kitchen copy | Explore Dining, Ask About Catering |
| `facilities` | 08 — Guest Facilities | Dining dusk permuted | `Every detail, considered.` Parking, Green Rooms, Common Restrooms, Pergola as interactive list/markers | View All Amenities |
| `invitation` | 09 — Invitation | Hall elevation graded to dusk | `Have a date in mind?` + subline | Booking, Enquiry |

After the journey, the canvas is covered by normal ivory sections in the document flow:

- `#gallery` — Gallery concept grid with category filters + accessible lightbox (caption, count, Prev/Next/Close).
- `#location` — Getting here: two approach cards with no unverified map links, directions by enquiry; Request a Visit.
- Preview block — `Be among the first to visit.` dusk still + Request a Visit. No fake reviews.
- `#faq` — `Before you visit.` accordion from `FAQS`, All Questions, Ask Our Team, date answer links to Booking.
- `#contact` — closing enquiry CTA + footer.

The header anchors required by the PDF are preserved: Spaces → `#spaces`, Celebrations → `#celebrations`, Dining → `#dining`, Gallery → `#gallery`, Location → `#location`.

## 7. Routes

**Current scope (updated 24 Dec 2026):** the owner asked to keep only the home page and rebuild every other module personally. All routes except `/` and their modules, the local API (`src/server/`), shared validation/API client, `PageHero` and `forms.css` have been removed; unknown paths redirect to `/`. Home's existing links to `/booking`, `/enquire`, `/spaces/*`, `/gallery`, `/faq`, etc. are kept as wiring targets for those future modules. The table below is the original planned route map.

| Route | Purpose |
| --- | --- |
| `/` | Cinematic journey + gallery/location/preview/FAQ/footer |
| `/booking` | Single-page booking request form |
| `/enquire` | Single-page enquiry form (accepts editable prefills via router state) |
| `/about` | Story, nature-first design, what to expect |
| `/spaces/hall` | Grand Convention Hall detail + Booking/Enquiry |
| `/spaces/rooftop-garden` | Rooftop Garden + dining detail + Booking/Enquiry |
| `/celebrations` | Occasions overview using shared `EVENTS` + Booking/Enquiry |
| `/dining` | Enclosed vegetarian kitchen and dining approach (no private limits) |
| `/amenities` | Parking, green rooms, common restrooms, pergola + capacity notes |
| `/gallery` | Filterable concept gallery + lightbox |
| `/faq` | All approved/draft FAQ entries + Ask Our Team |
| `/contact` | Contact paths, location note, forms |
| `/privacy` | Draft privacy notice explaining request data use |
| `*` | Not found with links home and to forms |

## 8. Data model and API behaviour

- `EVENTS`: `{ id, label, dateMode: 'single' | 'multi', blurb, image, imageAlt, featured? }`. Launch draft: Wedding Ceremony (single), Reception (single), Wedding & Reception (multi), Birthday Celebration (single), Engagement (single), Corporate Gathering (single).
- `AREAS`: `{ id, name, publicNote, badge?, capacity?, includedWith?: 'grand-hall', standalone: boolean }`.
  - `grand-hall`: "Up to 400 guests, including dining" (subject to confirmation).
  - `main-dining`: "Included with Hall"; auto-added when hall selected, locked while hall selected.
  - `rooftop-garden`: "Capacity shared with your proposal" (no 120).
  - `rooftop-dining`: "Capacity shared with your proposal" (no 100).
  - `pergola`: "Up to 15 guests".
- `validateBookingRequest` (shared client/server):
  - Required trimmed full name; optional email with format check; phone required with 10–15 digits after stripping non-digits (10-digit local numbers assumed +91); optional address; valid event id; dates in `YYYY-MM-DD`, not before today in Asia/Kolkata; single ignores end date; multi requires `endDate > startDate`; at least one valid area (main dining auto-attached when hall is selected; it cannot be submitted alone); guests positive integer.
  - Returns normalized payload + field-keyed errors.
- `validateEnquiryRequest`: full name required, phone valid, message required (≥ 5 non-whitespace chars).
- Server `POST /api/booking-requests`, `POST /api/enquiries`: same validators, request key for idempotent retries, writes `{ id, requestKey, type, status: 'new', createdAt, source, ...payload }` to `data/requests.json` (atomic-ish append via queue, gitignored), returns 201 JSON; validation errors 422 with `{ errors }`; unknown routes 404.
- No auto-blocking of dates, no availability claims, no admin UI yet. Staff inbox is the JSON file for local development only.

## 9. Decisions log

1. **Use layered concept-image 3D instead of speculative procedural architecture** — follows the PDF's "use labelled renders and ordinary links until accurate geometry is available" and avoids misrepresenting a building that is not built/approved.
2. **One R3F canvas for the home journey, fixed behind HTML** — follows the PDF, allows normal scrolling and full fallback, keeps DOM accessible.
3. **Sticky HTML panels inside tall sections, not GSAP pinning for every scene** — camera and local progress are linked to section visibility; no layout jumps for anchors; only the celebrations rail uses GSAP for horizontal travel.
4. **Lenis + GSAP ScrollTrigger** integrated in one place (`src/shared/hooks/useSmoothScroll.ts`): `autoRaf: false` so GSAP's ticker is the single rAF clock; `ScrollTrigger.update` on Lenis scroll; `lenis.resize()` on ScrollTrigger refresh; `anchors: false` (hash links go through `scrollToHash`); `syncTouch: false`; reduced-motion destroys Lenis and leaves native scroll in charge.
5. **Tailwind available but bespoke CSS used for the editorial art direction** — keeps complex scene styling readable while still allowing utilities.
6. **Main Dining auto-included with Hall** — matches the provided "if included with the hall" rule and avoids an invalid standalone request.
7. **No map embeds or `Get Directions` links yet** — placeholders are forbidden; the site offers "Ask for directions" prefilled with the chosen entrance instead.
8. **No phone/email/social/brochure links** — not supplied; contact happens through forms.
9. **Concept visuals labelled discreetly** — supplied images are renders/AI-modified references, not final venue photography.
10. **API as Vite middleware** — enables real end-to-end form testing locally without external accounts; production must replace JSON storage with durable DB/CRM + notifications.

## 10. Verification memory

- `pnpm lint` and `pnpm build` must pass.
- Check home route at desktop and mobile, scroll/reverse, anchor jumps, scene switcher, dining day/dusk blend, horizontal rail, FAQ, lightbox, reduced-motion fallback and WebGL-off fallback.
- Check `/booking` validation matrix and one successful save; check `/enquire` with prefills from visit/catering/directions/FAQ; inspect `data/booking-requests.json` and `data/enquiries.json` (local only).
- Never expose the raw PDF, artifacts or internal source notes to visitors.

## 11. Code architecture

- Module-based: only `src/modules/home/` currently exists (`pages/HomePage`, `components/` incl. `GalleryGrid` + `Lightbox` and `FaqAccordion` moved here, `hooks/useJourneyScroll`, `types`, `index.ts`). Other modules (`about`, `amenities`, `booking`, `celebrations`, `contact`, `dining`, `enquiry`, `faq`, `gallery`, `legal`, `spaces`) and `src/server/` were removed on owner request for them to rebuild.
- Shared layer `src/shared/`: `App.tsx` (router + shell, home-only route with `*` → `/` redirect), `components/` (header, footer, mobile bar, brand, Reveal, SiteReveal, CtaBand), `content/` (`site.ts`, `journey.ts`), `hooks/`, `lib/` (`gsap.ts`, `scroll.ts`, `utils.ts`), `styles/` (base, chrome, journey, gallery-faq, pages, reveal — imported from `src/index.css`). The opening `SiteReveal` overlay is an arch-window curtain with echo outlines, beveled frame and sheen; it expands to cover the viewport while the page sharpens from blur/scale (desktop), plays once per full load, skips reduced motion and hash deep-links.
- GSAP: plugins registered once in `src/shared/lib/gsap.ts`; all animation inside `useGSAP` with scope/cleanup; `gsap.matchMedia` for reduced motion; transforms/`autoAlpha` only; no GSDevTools in production.
