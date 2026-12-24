export interface Stage {
  key: string
  image: string
  alt: string
  /** Optional second texture used for an interactive swap or a local scroll blend. */
  alternateImage?: string
  alternateAlt?: string
  /** How the alternate texture is driven. */
  alternateMode?: 'spaces' | 'dining'
  /** Normalised focus point in the source image, measured from its top-left. */
  focus: [number, number]
  alternateFocus?: [number, number]
  zoom: number
  panX: number
  panY: number
  /** Colour grading strengths, 0..1. */
  dawn: number
  dusk: number
}

/**
 * One depth plane per home chapter. The camera dolly follows the active chapter
 * plus its local scroll progress, so copy and picture always agree.
 */
export const STAGES: Stage[] = [
  {
    key: 'arrival',
    image: '/images/hall-elevation.jpg',
    alt: 'Concept elevation of the Aarambika convention hall at first light',
    focus: [0.52, 0.48],
    zoom: 1.06,
    panX: 0,
    panY: 0.01,
    dawn: 0.35,
    dusk: 0,
  },
  {
    key: 'gate',
    image: '/images/arrival-gate.jpg',
    alt: 'Carved Balinese arrival gate with warm lanterns at dusk',
    focus: [0.5, 0.46],
    zoom: 1.05,
    panX: 0,
    panY: 0,
    dawn: 0,
    dusk: 0.14,
  },
  {
    key: 'venue',
    image: '/images/hall-elevation.jpg',
    alt: 'Close concept view of the convention hall roof, veranda and forecourt planting',
    focus: [0.55, 0.56],
    zoom: 1.2,
    panX: -0.015,
    panY: 0.015,
    dawn: 0.3,
    dusk: 0,
  },
  {
    key: 'spaces',
    image: '/images/hall-elevation.jpg',
    alt: 'The columned convention hall and its steep tiled roof',
    alternateImage: '/images/garden-statues.jpg',
    alternateAlt: 'Carved stone statues along a lush tropical garden path',
    alternateMode: 'spaces',
    focus: [0.53, 0.5],
    alternateFocus: [0.5, 0.46],
    zoom: 1.08,
    panX: 0.01,
    panY: 0.02,
    dawn: 0.24,
    dusk: 0.04,
  },
  {
    key: 'details',
    image: '/images/temple-fountain.jpg',
    alt: 'Tiered carved stone temple fountain beside a courtyard pool',
    focus: [0.56, 0.43],
    zoom: 1.05,
    panX: 0.005,
    panY: 0,
    dawn: 0.08,
    dusk: 0.1,
  },
  {
    key: 'celebrations',
    image: '/images/dining-dusk.jpg',
    alt: 'The dining pavilion glowing with warm light at dusk',
    focus: [0.5, 0.5],
    zoom: 1.06,
    panX: 0,
    panY: 0.01,
    dawn: 0,
    dusk: 0.18,
  },
  {
    key: 'dining',
    image: '/images/dining-day.jpg',
    alt: 'Thatched dining pavilion in daylight with a buffet counter and lush terrace planting',
    alternateImage: '/images/dining-dusk.jpg',
    alternateAlt: 'The dining pavilion at dusk with warm counter lighting',
    alternateMode: 'dining',
    focus: [0.5, 0.52],
    alternateFocus: [0.5, 0.52],
    zoom: 1.07,
    panX: 0,
    panY: 0.015,
    dawn: 0,
    dusk: 0,
  },
  {
    key: 'facilities',
    image: '/images/buddha-fountain.jpg',
    alt: 'A mossy stone Buddha face with water falling into a quiet pond',
    focus: [0.5, 0.45],
    zoom: 1.08,
    panX: 0.01,
    panY: 0.03,
    dawn: 0,
    dusk: 0.12,
  },
  {
    key: 'invitation',
    image: '/images/hall-elevation.jpg',
    alt: 'Concept elevation of the convention hall imagined in the warm light of dusk',
    focus: [0.52, 0.48],
    zoom: 1.08,
    panX: 0,
    panY: 0.03,
    dawn: 0,
    dusk: 0.86,
  },
]

export interface Chapter {
  id: string
  number: string
  label: string
}

/** Must stay in the same order as the `.journey-scene` elements on the home page. */
export const CHAPTERS: Chapter[] = [
  { id: 'top', number: '01', label: 'Arrival' },
  { id: 'entrances', number: '02', label: 'The Welcome' },
  { id: 'venue', number: '03', label: 'The Venue' },
  { id: 'spaces', number: '04', label: 'Spaces' },
  { id: 'details', number: '05', label: 'Details' },
  { id: 'celebrations', number: '06', label: 'Celebrations' },
  { id: 'dining', number: '07', label: 'Dining' },
  { id: 'facilities', number: '08', label: 'Facilities' },
  { id: 'invitation', number: '09', label: 'Invitation' },
]
