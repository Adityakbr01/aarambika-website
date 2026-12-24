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
    standalone: false,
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
    blurb: 'Morning rituals in the hall and an evening reception on a second day.',
    image: '/images/ref-dining.jpeg#night',
    imageAlt: 'Evening render of the dining pavilion.',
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
    blurb: 'A birthday lunch with family in the shade of the garden pergola.',
    image: '/images/pergola-detail.jpg',
    imageAlt: 'A sheltered garden gathering.',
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

export const FACADE = '/images/ref-facade.jpeg'
export const GATE = '/images/ref-gate.jpeg'
export const DAY = '/images/ref-dining.jpeg#day'
export const NIGHT = '/images/ref-dining.jpeg#night'
export const FOUNTAIN = '/images/ref-fountain.jpeg'
export const HALL = '/images/hall-interior.jpg'
export const ROOF = '/images/rooftop-garden.jpg'
export const OVERVIEW = '/images/site-overview.jpg'

function photo(id: string, src: string, category: GalleryItem['category'], title: string, caption: string): GalleryItem {
  return { id, src, category, title, caption, alt: title + '. ' + caption }
}

export const GALLERY_ITEMS = [
  photo('facade', FACADE, 'Architecture', 'The facade', 'Arched windows and a pitched roof frame the main entrance.'),
  photo('fountain', FOUNTAIN, 'Gardens', 'Water court', 'A carved stone fountain at the edge of a garden path.'),
  photo('hall', HALL, 'Spaces', 'Grand Convention Hall', 'Daylight across the vaulted timber ceiling.'),
  photo('gate', GATE, 'Architecture', 'Arrival gate', 'A pair of carved doors at dusk.'),
  photo('rooftop', ROOF, 'Spaces', 'Rooftop garden', 'An open terrace surrounded by planting.'),
  photo('dusk', NIGHT, 'Dining', 'Dining at dusk', 'Lantern light at the pavilion.'),
  photo('day', DAY, 'Dining', 'Daytime dining', 'An open-air setting beside the service counter.'),
  photo('path', '/images/ref-path.jpeg', 'Gardens', 'The garden path', 'Stepping stones through tropical foliage.'),
  photo('well', '/images/ref-well.jpeg', 'Gardens', 'Garden well', 'A stone well beneath flowering vines.'),
  photo('sculpture', '/images/ref-sculpture.jpeg', 'Gardens', 'Stone and water', 'A sculptural waterfall surrounded by ferns.'),
  photo('pergola', '/images/pergola-detail.jpg', 'Gardens', 'Garden pergola', 'A shaded corner for up to 15 guests.'),
  photo('wedding', '/images/celebration-wedding.jpg', 'Celebrations', 'Morning vows', 'A floral wedding setting under the timber ceiling.'),
  photo('reception', '/images/celebration-reception.jpg', 'Celebrations', 'Twilight reception', 'Long tables beneath festoon lights.'),
  photo('corporate', '/images/celebration-corporate.jpg', 'Celebrations', 'Corporate gathering', 'A daytime meeting with a garden outlook.'),
  photo('overview', OVERVIEW, 'Architecture', 'The grounds', 'An illustrative overview of the hall and garden.'),
  photo('material', '/images/provided-terracotta-weaver.jpg', 'Architecture', 'Timber and terracotta', 'Design reference from Rumahuni Permata Pilar, architect Henny Permatasari.'),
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
