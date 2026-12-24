import type { GalleryItem } from '../../shared/content/site'
import { GALLERY } from '../../shared/content/site'

export type SpaceSlug = 'hall' | 'rooftop-garden'

export interface SpaceFact {
  label: string
  value: string
}

export interface SpacePageContent {
  slug: SpaceSlug
  eyebrow: string
  cardLabel: string
  cardText: string
  cardImage: string
  cardImageAlt: string
  cardFocus: string
  cardPoints: string[]
  titleLead: string
  titleEmphasis: string
  intro: string
  image: string
  imageAlt: string
  focus: string
  facts: SpaceFact[]
  notes: { title: string; text: string }[]
  galleryIds: string[]
  bookingState: { source: string }
}

const pickGallery = (ids: string[]): GalleryItem[] =>
  ids
    .map((id) => GALLERY.find((item) => item.id === id))
    .filter((item): item is GalleryItem => Boolean(item))

export const SPACE_PAGES: Record<SpaceSlug, SpacePageContent> = {
  hall: {
    slug: 'hall',
    eyebrow: 'Grand Convention Hall',
    cardLabel: 'Indoors · The main hall',
    cardText:
      'A steep tiled roof, tall arched openings and a columned veranda opening onto a planted forecourt.',
    cardImage: '/images/hall-elevation.jpg',
    cardImageAlt:
      'Concept elevation of the convention hall with a steep tiled roof, tall arched openings and a columned veranda',
    cardFocus: '52% 48%',
    cardPoints: ['Up to 400 guests, including dining', 'Main Dining included with hall requests'],
    titleLead: 'Grand Convention',
    titleEmphasis: 'Hall.',
    intro:
      'A hall imagined beneath a steep tiled roof, with tall arched openings and a columned veranda that opens onto a planted forecourt.',
    image: '/images/hall-elevation.jpg',
    imageAlt:
      'Concept elevation of the convention hall with a steep tiled roof, tall arched openings and a columned veranda',
    focus: '52% 46%',
    facts: [
      { label: 'Capacity', value: 'Up to 400 guests, including dining' },
      { label: 'Dining', value: 'Main Dining Area included with hall requests' },
      { label: 'Setting', value: 'Bengaluru, Karnataka' },
    ],
    notes: [
      {
        title: 'A combined capacity, carefully stated',
        text: 'The 400-guest figure is a single combined estimate that already includes dining. It is never added to dining seats, and the final capacity for your occasion is confirmed with your proposal.',
      },
      {
        title: 'The architectural direction',
        text: 'Concept visuals show a generous multi-tiered roof, arched openings and a deep veranda. These images are design direction, not a measured architectural drawing.',
      },
      {
        title: 'Dining close to the celebration',
        text: 'When you request the Grand Convention Hall, the Main Dining Area is included automatically. Menus are discussed with our team around an enclosed vegetarian kitchen.',
      },
    ],
    galleryIds: ['hall-elevation', 'arrival-gate', 'dining-day'],
    bookingState: { source: 'space-hall' },
  },
  'rooftop-garden': {
    slug: 'rooftop-garden',
    eyebrow: 'Rooftop Garden',
    cardLabel: 'Open air · Above the hall',
    cardText:
      'An open-air garden above the hall, imagined for ceremonies, portraits and evenings under lantern light.',
    cardImage: '/images/garden-statues.jpg',
    cardImageAlt: 'Carved stone statues along a stepping-stone path in a lush tropical garden',
    cardFocus: '50% 46%',
    cardPoints: ['Open-air garden setting', 'Rooftop Dining requested separately'],
    titleLead: 'Rooftop',
    titleEmphasis: 'Garden.',
    intro:
      'An open-air garden above the hall, imagined for ceremonies, portraits and evenings beneath the sky — with water features, carving and planting throughout.',
    image: '/images/garden-statues.jpg',
    imageAlt: 'Carved stone statues along a stepping-stone path in a lush tropical garden',
    focus: '50% 46%',
    facts: [
      { label: 'Setting', value: 'Open-air rooftop garden, Bengaluru, Karnataka' },
      { label: 'Dining', value: 'Rooftop Dining requested separately from the garden' },
      { label: 'Capacity', value: 'Confirmed with your proposal' },
    ],
    notes: [
      {
        title: 'Under the sky',
        text: 'The garden is imagined as an open-air setting for ceremonies and evening gatherings, with carved guardians, still water and flowering vines shaping the atmosphere.',
      },
      {
        title: 'Garden and dining, requested separately',
        text: 'Rooftop Dining sits beneath the sky as its own area. When you request the Rooftop Garden Event Space, let our team know if you would also like to add Rooftop Dining.',
      },
      {
        title: 'Capacity shared with your proposal',
        text: 'Garden and dining capacities are being finalised with our team and are shared with your proposal rather than published here. We will confirm the right fit for your guest count when we speak.',
      },
    ],
    galleryIds: ['garden-statues', 'temple-fountain', 'buddha-fountain', 'flower-well'],
    bookingState: { source: 'space-rooftop-garden' },
  },
}

export const SPACE_SLUGS: SpaceSlug[] = ['hall', 'rooftop-garden']

export function isSpaceSlug(value: string | undefined): value is SpaceSlug {
  return value === 'hall' || value === 'rooftop-garden'
}

export { pickGallery }
