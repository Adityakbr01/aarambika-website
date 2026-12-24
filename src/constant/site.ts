/**
 * Single source of truth for Aarambika's public copy, spaces, events, FAQs and visuals.
 * Non-negotiable guardrails (from docs/PROJECT_MEMORY.md and the handoff PDF):
 * - No street addresses, phone numbers, emails, map pins, prices, hours or social links.
 * - Location is "Bengaluru, Karnataka" only.
 * - Grand Convention Hall: up to 400 guests INCLUDING dining (combined, subject to confirmation).
 * - Rooftop Garden, Main Dining and Rooftop Dining seat limits are PRIVATE until verified.
 *   Never place 120, 90 or 100 in public UI, meta tags or structured data.
 * - Pergola / Gazebo: 15 guests may be shown.
 * - Project visuals are labelled as concept or supplied reference imagery until approved photography is provided.
 */

export type DateMode = 'single' | 'multi'

export interface SpaceArea {
  id: 'grand-hall' | 'main-dining' | 'rooftop-garden' | 'rooftop-dining' | 'pergola'
  name: string
  publicNote: string
  badge?: string
  includedWith?: 'grand-hall'
  standalone: boolean
}

export interface EventOption {
  id: string
  label: string
  dateMode: DateMode
  blurb: string
  image: string
  imageAlt: string
}

export interface GalleryItem {
  id: string
  src: string
  category: 'Architecture' | 'Spaces' | 'Gardens' | 'Dining' | 'Celebrations'
  title: string
  caption: string
  alt: string
}

export interface FaqEntry {
  id: string
  question: string
  answer: string
  showBookingLink?: boolean
}

export interface FacilityMarker {
  id: 'parking' | 'green-rooms' | 'restrooms' | 'pergola'
  label: string
  summary: string
  x: number
  y: number
}

export interface VenueFact {
  id: 'ceiling' | 'green-rooms' | 'parking'
  label: string
  detail: string
  image: string
  focusX: number
  focusY: number
  zoom: number
}

export const SITE_META = {
  brand: 'Aarambika',
  tagline: 'A Beginning in the Green',
  location: 'Bengaluru, Karnataka',
  announcement: 'Planning a celebration? Ask about a venue preview.',
  announcementPrefill: "I'd like to arrange a visit to Aarambika.",
} as const

export const NAV_LINKS = [
  { label: 'Spaces', href: '#spaces' },
  { label: 'Celebrations', href: '#celebrations' },
  { label: 'Dining', href: '#dining' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Location', href: '#location' },
] as const

export const CHAPTER_RAIL = [
  { id: 'top', number: '01', label: 'Arrival' },
  { id: 'entrances', number: '02', label: 'Entrances' },
  { id: 'venue', number: '03', label: 'Venue' },
  { id: 'spaces', number: '04', label: 'Spaces' },
  { id: 'details', number: '05', label: 'Details' },
  { id: 'celebrations', number: '06', label: 'Celebrations' },
  { id: 'dining', number: '07', label: 'Dining' },
  { id: 'facilities', number: '08', label: 'Facilities' },
  { id: 'invitation', number: '09', label: 'Invitation' },
] as const

export const AREAS: SpaceArea[] = [
  {
    id: 'grand-hall',
    name: 'Grand Convention Hall',
    publicNote: 'Up to 400 guests, including dining (subject to confirmation).',
    standalone: true,
  },
  {
    id: 'main-dining',
    name: 'Main Dining Area',
    publicNote: 'Served alongside the hall. Seated layout shared during your proposal.',
    badge: 'Included with Hall',
    includedWith: 'grand-hall',
    standalone: false,
  },
  {
    id: 'rooftop-garden',
    name: 'Rooftop Garden Event Space',
    publicNote: 'Open-air terrace setting. Capacity shared with your proposal.',
    standalone: true,
  },
  {
    id: 'rooftop-dining',
    name: 'Rooftop Dining Area',
    publicNote: 'Separate rooftop dining space. Seating confirmed by our team.',
    standalone: true,
  },
  {
    id: 'pergola',
    name: 'Pergola / Gazebo Seating Area',
    publicNote: 'Up to 15 guests. Available as an optional request.',
    standalone: true,
  },
]

export const ENTRANCES = [
  {
    id: '80ft' as const,
    label: '80 Feet Road',
    headline: 'Primary carriage approach',
    description:
      'A calm arrival off the main avenue, framed by carved teak doors, warm sandstone pillars and evening lanterns.',
    prefill: 'I would like directions and details for the 80 Feet Road entrance.',
    panX: -0.06,
    panY: 0.0,
    zoom: 1.04,
  },
  {
    id: 'lake' as const,
    label: 'Lake & Temple View',
    headline: 'Garden-side threshold',
    description:
      'A quieter approach bordered by tropical planting, stone paving and soft filtered light along the temple corridor.',
    prefill: 'I would like directions and details for the Lake & Temple View entrance.',
    panX: 0.07,
    panY: -0.02,
    zoom: 1.12,
  },
] as const

export const VENUE_FACTS: VenueFact[] = [
  {
    id: 'ceiling',
    label: '30-Foot Ceiling',
    detail: 'Soaring vaulted timber proportions designed for natural daylight and calm acoustics.',
    image: '/images/hall-interior.jpg',
    focusX: 0.5,
    focusY: 0.25,
    zoom: 1.12,
  },
  {
    id: 'green-rooms',
    label: 'Two Green Rooms',
    detail: 'Two private preparation rooms with attached restrooms for hosts and families.',
    image: '/images/hero-sunrise.jpg',
    focusX: 0.34,
    focusY: 0.56,
    zoom: 1.16,
  },
  {
    id: 'parking',
    label: 'On-Site Guest Parking',
    detail: 'Dedicated, tree-shaded parking tucked discreetly away from the celebration courts.',
    image: '/images/site-overview.jpg',
    focusX: 0.72,
    focusY: 0.62,
    zoom: 1.1,
  },
]

export const EVENTS: EventOption[] = [
  {
    id: 'wedding-ceremony',
    label: 'Wedding Ceremony',
    dateMode: 'single',
    blurb: 'Sacred morning vows beneath a soaring timber canopy and arched garden light.',
    image: '/images/celebration-wedding.jpg',
    imageAlt: 'Concept visual of a Bali-inspired wedding ceremony setup inside the convention hall.',
  },
  {
    id: 'reception',
    label: 'Reception',
    dateMode: 'single',
    blurb: 'Lantern-lit evenings spilling across stone courts, warm teak tables and tropical air.',
    image: '/images/celebration-reception.jpg',
    imageAlt: 'Concept visual of an evening wedding reception under warm string lights and lanterns.',
  },
  {
    id: 'wedding-reception-multi',
    label: 'Wedding & Reception',
    dateMode: 'multi',
    blurb: 'Two unhurried days moving from morning rituals in the hall to twilight dining outdoors.',
    image: '/images/dining-dusk.jpg',
    imageAlt: 'Concept visual of Aarambika exterior illuminated softly at dusk.',
  },
  {
    id: 'engagement',
    label: 'Engagement',
    dateMode: 'single',
    blurb: 'Intimate family gatherings framed by water courts, carved stone and jasmine.',
    image: '/images/rooftop-garden.jpg',
    imageAlt: 'Concept visual of the landscaped open-air rooftop garden terrace at golden hour.',
  },
  {
    id: 'birthday',
    label: 'Birthday Celebration',
    dateMode: 'single',
    blurb: 'Milestone dinners hosted beneath thatched eaves, warm amber lighting and calm greenery.',
    image: '/images/dining-dusk.jpg',
    imageAlt: 'Concept visual of the open-air dining pavilion glowing at twilight.',
  },
  {
    id: 'corporate',
    label: 'Corporate Gathering',
    dateMode: 'single',
    blurb: 'Quiet offsites, launches and leadership summits surrounded by gardens and daylight.',
    image: '/images/celebration-corporate.jpg',
    imageAlt: 'Concept visual of a calm daytime corporate gathering inside the vaulted hall.',
  },
]

export const FACILITIES: FacilityMarker[] = [
  {
    id: 'parking',
    label: 'Parking',
    summary: 'Dedicated on-site guest parking tucked softly beside the garden arrival border.',
    x: 78,
    y: 68,
  },
  {
    id: 'green-rooms',
    label: 'Green Rooms',
    summary: 'Two private preparation rooms with attached restrooms.',
    x: 34,
    y: 44,
  },
  {
    id: 'restrooms',
    label: 'Common Restrooms',
    summary: 'Well-lit, easily accessible common restrooms positioned along the main garden corridor.',
    x: 56,
    y: 58,
  },
  {
    id: 'pergola',
    label: 'Pergola',
    summary: 'A quiet corner for 15 beneath the carved timber pergola and cascading foliage.',
    x: 20,
    y: 64,
  },
]

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'g-hero-sunrise',
    src: '/images/hero-sunrise.jpg',
    category: 'Architecture',
    title: 'Sunrise Elevation',
    caption: 'Pitched shingled roof, arched bronze windows and sandstone columns at first light.',
    alt: 'Concept visual of Aarambika convention hall exterior at sunrise.',
  },
  {
    id: 'g-hero-dusk',
    src: '/images/dining-dusk.jpg',
    category: 'Architecture',
    title: 'Evening Illumination',
    caption: 'The same architectural elevation gently transformed by warm dusk lighting.',
    alt: 'Concept visual of Aarambika convention hall illuminated at dusk.',
  },
  {
    id: 'g-gate',
    src: '/images/arrival-gate.jpg',
    category: 'Architecture',
    title: 'Balinese Arrival Gate',
    caption: 'Carved teak double doors framed by sandstone pillars and amber wall lanterns.',
    alt: 'Concept visual of the Balinese-inspired arrival gate at dusk.',
  },
  {
    id: 'g-hall',
    src: '/images/hall-interior.jpg',
    category: 'Spaces',
    title: 'Grand Convention Hall',
    caption: 'Vaulted 30-foot timber ceiling opening onto tropical planting through tall arched windows.',
    alt: 'Concept visual of the soaring Grand Convention Hall interior.',
  },
  {
    id: 'g-rooftop',
    src: '/images/rooftop-garden.jpg',
    category: 'Spaces',
    title: 'Rooftop Garden Terrace',
    caption: 'Open-air celebration terrace ringed by lush planters and warm limestone paving.',
    alt: 'Concept visual of the open-air rooftop garden terrace at golden hour.',
  },
  {
    id: 'g-overview',
    src: '/images/site-overview.jpg',
    category: 'Architecture',
    title: 'Estate Overview',
    caption: 'Indicative concept layout bringing hall, terrace, dining pavilion and water courts together.',
    alt: 'Concept visual showing an elevated overview of the Bali-inspired estate.',
  },
  {
    id: 'g-sanctuary',
    src: '/images/garden-sanctuary.jpg',
    category: 'Gardens',
    title: 'Courtyard Water Sanctuary',
    caption: 'Tiered volcanic stone fountain spilling gently into a calm slate reflection pool.',
    alt: 'Concept visual of the carved stone courtyard fountain and reflection pool.',
  },
  {
    id: 'g-pergola',
    src: '/images/pergola-detail.jpg',
    category: 'Gardens',
    title: 'Garden Pergola',
    caption: 'An intimate shaded corner for 15 framed by flowering vines, stone and bonsai.',
    alt: 'Concept visual of the carved teak garden pergola surrounded by tropical flowers.',
  },
  {
    id: 'g-dining-day',
    src: '/images/dining-day.jpg',
    category: 'Dining',
    title: 'Dining Pavilion — Day',
    caption: 'Thatched open-air dining edge paired with an enclosed vegetarian kitchen.',
    alt: 'Concept visual of the thatched dining pavilion in soft morning daylight.',
  },
  {
    id: 'g-dining-dusk',
    src: '/images/dining-dusk.jpg',
    category: 'Dining',
    title: 'Dining Pavilion — Dusk',
    caption: 'The same dining terrace bathed in warm amber light after sunset.',
    alt: 'Concept visual of the thatched dining pavilion illuminated at twilight.',
  },
  {
    id: 'g-wedding',
    src: '/images/celebration-wedding.jpg',
    category: 'Celebrations',
    title: 'Morning Vows',
    caption: 'Draft wedding ceremony styling with teak mandap, jasmine and warm brass lamps.',
    alt: 'Concept visual of a wedding ceremony setup inside the sunlit convention hall.',
  },
  {
    id: 'g-reception',
    src: '/images/celebration-reception.jpg',
    category: 'Celebrations',
    title: 'Twilight Reception',
    caption: 'Long teak tables, ivory linens and warm canopy lighting for evening celebrations.',
    alt: 'Concept visual of an evening reception lit by warm canopy string lights.',
  },
]

export const GALLERY_CATEGORIES = [
  'All',
  'Architecture',
  'Spaces',
  'Gardens',
  'Dining',
  'Celebrations',
] as const

export const FAQS: FaqEntry[] = [
  {
    id: 'guests',
    question: 'How many guests can Aarambika host?',
    answer:
      'The Grand Convention Hall accommodates up to 400 guests including dining as a single combined figure, subject to final confirmation. Separate seating figures for the rooftop garden and dining spaces are shared directly with your proposal once verified.',
  },
  {
    id: 'food',
    question: 'Is the kitchen vegetarian?',
    answer:
      'Yes. Dining is supported by an enclosed vegetarian kitchen with dedicated preparation, cooking, storage and service areas connected smoothly to the pavilion.',
  },
  {
    id: 'parking',
    question: 'Is on-site parking available for guests?',
    answer:
      'Yes. Dedicated guest parking is positioned on-site along the estate border so arrivals remain unhurried and clear of the garden courts.',
  },
  {
    id: 'visit',
    question: 'Can we visit the venue in person?',
    answer:
      'Use Request a Visit to share your name, mobile number and a brief note. Exact approach pins and directions are shared personally by our team when we call you back.',
  },
  {
    id: 'date',
    question: 'How do we check if our preferred date is free?',
    answer:
      'Submit a booking request with your event type, preferred date or date range, chosen spaces and approximate guest count. Requests do not reserve or block a date automatically — our team will call you to confirm availability.',
    showBookingLink: true,
  },
]
