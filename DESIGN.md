# Aarambika / The Living Threshold

## Brief

Aarambika is a premium Bali-inspired convention hall and rooftop garden in Bengaluru. The homepage should feel like a continuous arrival: facade at sunrise, carved threshold, vaulted hall, rooftop garden, celebration setups, dining at dusk, then a quiet booking invitation. The primary job is to turn curiosity into a venue enquiry or booking request.

Assumptions: the supplied imagery is concept imagery and the approved architectural model is not available in this repository, so the 3D route is implemented as a performant layered image/camera simulation with a clear fallback. Business details, capacities and map links remain intentionally editable and conservative.

## Concept card

- Idea: one scroll feels like walking through Aarambika from first light to the last lantern.
- Metaphor: an architectural threshold — each section is a new room, garden court or pause in the arrival path.
- Signature: the hero moves from sunrise facade into an aerial property layer and a carved gate, while the spaces scene uses perspective depth and a 3D image plane.
- Emotion: calm anticipation, then a sense of being invited in.
- Motion verb: drift, settle and wipe — like moving through a warm architectural sequence without disappearing content.
- Screenshot: the hero headline over the timber facade with the gold estate seal and coordinate rail.

## Art direction

- Palette: forest `#122B22`, deep forest `#06110C`, warm ivory `#F8F5EE`, sand `#DDD2BD`, champagne `#D6B676`, moss `#17382B`.
- Type: Cormorant Garamond Variable for architectural display headlines and Poppins for readable body copy, navigation, forms and metadata.
- Grid: wide 12-column editorial grid on desktop; image-forward split layouts; a 22px mobile gutter; one-pixel hairlines for the navigation rail and route chips.
- Shape: square corners for a crafted architectural feel; circular only for the estate seal, marker orb and mobile menu trigger.
- Motion: GSAP + ScrollTrigger + Lenis on one ticker. Scroll progress controls parallax, pinned spaces, horizontal celebration cards and the dining daylight-to-dusk blend. Reduced motion removes the scroll theatrics and keeps the HTML sequence fully accessible.

## Build notes

- Stack: Vite + React + TypeScript, retained from the existing project. GSAP/ScrollTrigger and Lenis are already installed and match the handoff guide.
- The first frame is a real HTML heading over the supplied sunrise facade, so the page remains useful before or without a 3D model.
- Booking and enquiry are single-screen client-side interactions in this prototype. They validate browser-required fields and show the handoff-approved confirmation copy; connect the form submit handlers to the production endpoints when the backend is available.
- Supplied reference imagery is labelled in the UI; project concept imagery remains clearly marked until approved photography is provided.
