export const SITE = {
  name: 'Aarambika',
  legalName: 'Aarambika Convention Hall & Rooftop Garden',
  tagline: 'Convention Hall & Rooftop Garden',
  location: 'Bengaluru, Karnataka',
  locationShort: 'Bengaluru',
  heroLine: 'Where nature celebrates with you.',
  heroSubline: 'A Bali-inspired convention hall and rooftop garden in Bengaluru.',
  announcement: 'Planning a celebration? Ask about a venue preview.',
  description:
    'Aarambika is a Bali-inspired convention hall and rooftop garden in Bengaluru, created for weddings, receptions and celebrations in the lap of nature.',
} as const

/** Default prefill for visit-request enquiries. */
export const VISIT_MESSAGE = 'I’d like to arrange a visit to Aarambika.'

export type DateMode = 'single' | 'multi'

export interface EventOption {
  id: string
  label: string
  dateMode: DateMode
  blurb: string
  image: string
  imageAlt: string
}

/**
 * Launch draft. Replace with the client-approved event list before go-live.
 * `dateMode` drives the booking form and server validation.
 */
export const EVENTS: EventOption[] = [
  {
    id: 'wedding-ceremony',
    label: 'Wedding Ceremony',
    dateMode: 'single',
    blurb: 'A graceful beginning beneath carved eaves, lantern light and open sky.',
    image: '/images/arrival-gate.jpg',
    imageAlt: 'A couple walking through a lantern-lit Balinese arrival gate at dusk',
  },
  {
    id: 'reception',
    label: 'Reception',
    dateMode: 'single',
    blurb: 'An evening of warm light, generous tables and a hall that holds everyone you love.',
    image: '/images/hall-elevation.jpg',
    imageAlt: 'Concept elevation of the Aarambika convention hall with a steep tiled roof and columned veranda',
  },
  {
    id: 'wedding-reception',
    label: 'Wedding & Reception',
    dateMode: 'multi',
    blurb: 'Two days, one seamless celebration — from the ceremony to the final farewell.',
    image: '/images/dining-dusk.jpg',
    imageAlt: 'Dining pavilion glowing with warm lights at dusk',
  },
  {
    id: 'birthday',
    label: 'Birthday Celebration',
    dateMode: 'single',
    blurb: 'Milestones, first birthdays and everything in between, held in a garden of surprises.',
    image: '/images/dining-day.jpg',
    imageAlt: 'Daytime view of the thatched dining pavilion surrounded by lush planting',
  },
  {
    id: 'engagement',
    label: 'Engagement',
    dateMode: 'single',
    blurb: 'An intimate promise, framed by frangipani, still water and the people who matter most.',
    image: '/images/flower-well.jpg',
    imageAlt: 'Stone well draped in pink and purple flowers',
  },
  {
    id: 'corporate',
    label: 'Corporate Gathering',
    dateMode: 'single',
    blurb: 'Off-sites, launches and team evenings that feel a world away from the boardroom.',
    image: '/images/garden-statues.jpg',
    imageAlt: 'Carved stone guardians along a tropical garden path',
  },
]

export type AreaId =
  | 'grand-hall'
  | 'main-dining'
  | 'rooftop-garden'
  | 'rooftop-dining'
  | 'pergola'

export interface AreaOption {
  id: AreaId
  name: string
  publicNote: string
  badge?: string
  includedWith?: AreaId
  standalone: boolean
}

/**
 * Public capacity wording follows the handoff PDF:
 * - Hall: 400 including dining (combined; never add dining seats to it).
 * - Main dining, rooftop garden and rooftop dining figures are PRIVATE until verified.
 * - Pergola: 15 guests.
 */
export const AREAS: AreaOption[] = [
  {
    id: 'grand-hall',
    name: 'Grand Convention Hall',
    publicNote: 'Up to 400 guests, including dining. Final capacity confirmed with your proposal.',
    standalone: true,
  },
  {
    id: 'main-dining',
    name: 'Main Dining Area',
    publicNote: 'Dining for your hall celebration. Sittings are planned with our team.',
    badge: 'Included with Hall',
    includedWith: 'grand-hall',
    standalone: false,
  },
  {
    id: 'rooftop-garden',
    name: 'Rooftop Garden Event Space',
    publicNote: 'An open-air garden setting. Capacity is shared with your proposal.',
    standalone: true,
  },
  {
    id: 'rooftop-dining',
    name: 'Rooftop Dining Area',
    publicNote: 'Dining beneath the sky, requested separately from the garden. Capacity is shared with your proposal.',
    standalone: true,
  },
  {
    id: 'pergola',
    name: 'Pergola / Gazebo Seating Area',
    publicNote: 'An intimate garden corner for up to 15 guests.',
    standalone: true,
  },
]

export const AREA_NAMES: Record<AreaId, string> = Object.fromEntries(
  AREAS.map((area) => [area.id, area.name]),
) as Record<AreaId, string>

export type GalleryCategory = 'Architecture' | 'Gardens' | 'Dining'

export interface GalleryItem {
  id: string
  src: string
  alt: string
  category: GalleryCategory
  title: string
  caption: string
}

export const GALLERY: GalleryItem[] = [
  {
    id: 'hall-elevation',
    src: '/images/hall-elevation.jpg',
    alt: '3D concept elevation of the convention hall with a steep tiled roof, tall arched openings and a columned veranda',
    category: 'Architecture',
    title: 'The Grand Elevation',
    caption:
      'A concept view of the convention hall: a steep tiled roof, tall arched openings and a columned veranda opening onto a planted forecourt.',
  },
  {
    id: 'arrival-gate',
    src: '/images/arrival-gate.jpg',
    alt: 'Carved timber Balinese gate with warm lanterns and a couple walking through at dusk',
    category: 'Architecture',
    title: 'The Arrival Gate',
    caption:
      'Carved timber doors, warm lantern light and tropical planting set the tone for the welcome that follows.',
  },
  {
    id: 'garden-statues',
    src: '/images/garden-statues.jpg',
    alt: 'Carved stone statues arranged along a stepping-stone path in a lush tropical garden',
    category: 'Gardens',
    title: 'A Path of Stillness',
    caption:
      'Carved guardians line a stepping-stone path through palms, bamboo and quiet water.',
  },
  {
    id: 'temple-fountain',
    src: '/images/temple-fountain.jpg',
    alt: 'Tiered carved stone temple fountain with a stream falling into a courtyard pool',
    category: 'Gardens',
    title: 'The Temple Fountain',
    caption:
      'A tiered stone fountain brings sound and movement to the courtyard, with a ripple pool at its base.',
  },
  {
    id: 'buddha-fountain',
    src: '/images/buddha-fountain.jpg',
    alt: 'Serene stone Buddha head with water cascading over it into a pebble-lined pond',
    category: 'Gardens',
    title: 'A Quiet Water Court',
    caption:
      'Water traces a mossy stone face and settles into a still pond — a pause built into the landscape.',
  },
  {
    id: 'flower-well',
    src: '/images/flower-well.jpg',
    alt: 'Stone well under a timber canopy, draped in pink and purple flowering vines',
    category: 'Gardens',
    title: 'The Flower Well',
    caption:
      'Bougainvillea and frangipani spill over a rustic stone well, an intimate backdrop for photographs.',
  },
  {
    id: 'dining-day',
    src: '/images/dining-day.jpg',
    alt: 'Concept render of a thatched dining pavilion in daylight with a buffet counter and planted terrace edge',
    category: 'Dining',
    title: 'The Dining Pavilion',
    caption:
      'A thatched dining pavilion, a warm mural and a living edge of greenery frame shared meals by day.',
  },
  {
    id: 'dining-dusk',
    src: '/images/dining-dusk.jpg',
    alt: 'The same thatched dining pavilion at dusk with warm counter lighting and string lights',
    category: 'Dining',
    title: 'Evenings at the Pavilion',
    caption:
      'As the light softens, the counter glows and the pavilion turns into an intimate evening setting.',
  },
]

export interface FaqItem {
  id: string
  question: string
  answer: string
  action?: { label: string; kind: 'booking' | 'enquire' }
}

export const FAQS: FaqItem[] = [
  {
    id: 'guest-limits',
    question: 'How many guests can Aarambika host?',
    answer:
      'Our team confirms the right space and final capacity for your occasion. The Grand Convention Hall is planned for up to 400 guests including dining; capacities for the rooftop garden and dining areas are shared with your proposal.',
  },
  {
    id: 'food',
    question: 'Is the food vegetarian?',
    answer:
      'Yes. Dining is planned around an enclosed vegetarian kitchen. Tell us a little about the menu you have in mind when you enquire, and our team will discuss the options with you.',
  },
  {
    id: 'parking',
    question: 'Is parking available at the venue?',
    answer:
      'Yes — parking for 100 cars is part of the venue. Our team can share arrival guidance for your chosen entrance when you get in touch.',
  },
  {
    id: 'visit',
    question: 'Can we visit before booking?',
    answer:
      'We welcome visits by prior arrangement so the team can show you the spaces. Send a visit request and we will call you back to arrange a convenient time.',
    action: { label: 'Request a visit', kind: 'enquire' },
  },
  {
    id: 'dates',
    question: 'How do I check whether my date is available?',
    answer:
      'Send a booking request with your preferred date or dates and the areas you have in mind. Our team checks availability and calls you to confirm. Submitting the form does not block the date.',
    action: { label: 'Start a booking request', kind: 'booking' },
  },
  {
    id: 'images',
    question: 'Are the images on this website final photographs?',
    answer:
      'The images shown here are concept visuals created to share the design direction and atmosphere of Aarambika. They are not final photographs of the completed venue; approved photography and renders will replace them.',
  },
]

export interface Facility {
  id: string
  name: string
  summary: string
  detail: string
  icon: 'car' | 'door' | 'restroom' | 'pergola'
}

export const FACILITIES: Facility[] = [
  {
    id: 'parking',
    name: 'Parking',
    summary: '100 cars',
    detail: 'Parking for 100 cars is part of the venue, with arrival guidance shared for your chosen entrance.',
    icon: 'car',
  },
  {
    id: 'green-rooms',
    name: 'Green Rooms',
    summary: 'Two private rooms',
    detail:
      'Two private preparation rooms with attached restrooms give the couple, families and performers a calm place to get ready.',
    icon: 'door',
  },
  {
    id: 'restrooms',
    name: 'Common Restrooms',
    summary: 'For guests',
    detail: 'Common restrooms are planned for guests across the venue, in addition to the green room restrooms.',
    icon: 'restroom',
  },
  {
    id: 'pergola',
    name: 'Pergola / Gazebo',
    summary: 'Up to 15 guests',
    detail:
      'An intimate garden seating area for up to 15 guests — ideal for a quiet ceremony, mehendi corner or family portraits.',
    icon: 'pergola',
  },
]

export const APPROACHES = [
  {
    id: 'road',
    name: '80 Feet Road',
    label: 'The main approach',
    description:
      'Arrive from 80 Feet Road and meet the full sweep of the elevation before stepping through the gate. Share a few details and our team will send you the verified pin and driving directions.',
  },
  {
    id: 'lake',
    name: 'Lake & Temple View',
    label: 'The quieter approach',
    description:
      'Approach from the Lake & Temple View side for a slower arrival through the neighbourhood. Request directions and our team will share the verified pin for this gate with you.',
  },
] as const

export type ApproachId = (typeof APPROACHES)[number]['id']
