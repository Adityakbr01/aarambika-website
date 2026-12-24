import { AREAS, AREA_NAMES, EVENTS, type AreaId, type DateMode } from '../content/site.ts'

export type FieldErrors = Record<string, string>

export interface BookingData {
  fullName: string
  email?: string
  phone: string
  address?: string
  eventType: string
  eventMode: DateMode
  startDate: string
  endDate?: string
  areas: AreaId[]
  guests: number
  requestKey?: string
  source?: string
}

export interface EnquiryData {
  fullName: string
  phone: string
  message: string
  requestKey?: string
  source?: string
}

export interface ValidationResult<T> {
  valid: boolean
  errors: FieldErrors
  data?: T
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Today's calendar date in Bengaluru as YYYY-MM-DD, independent of the visitor's timezone. */
export function todayInBengaluru(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

export function isValidDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function cleanText(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function phoneDigits(value: string): string {
  return value.replace(/\D/g, '')
}

function validateName(value: unknown, errors: FieldErrors, key = 'fullName') {
  const name = cleanText(value, 120)
  if (!name) errors[key] = 'Please enter your full name.'
  else if (name.length < 2) errors[key] = 'Please enter your full name.'
  return name
}

function validatePhone(value: unknown, errors: FieldErrors) {
  const phone = cleanText(value, 40)
  const digits = phoneDigits(phone)
  if (!phone) errors.phone = 'Please enter your phone number.'
  else if (digits.length < 10 || digits.length > 15) {
    errors.phone = 'Please enter a valid phone number with country code.'
  }
  return phone
}

function cleanRequestKey(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9-]{8,80}$/.test(value) ? value : undefined
}

function cleanSource(value: unknown) {
  return cleanText(value, 80) || 'website'
}

/** Shared by the booking form and the API route. Never blocks or reserves inventory. */
export function validateBookingRequest(input: unknown, today = todayInBengaluru()): ValidationResult<BookingData> {
  const errors: FieldErrors = {}
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>

  const fullName = validateName(raw.fullName, errors)

  const email = cleanText(raw.email, 160)
  if (email && !EMAIL_PATTERN.test(email)) errors.email = 'Please check your email address.'

  const phone = validatePhone(raw.phone, errors)

  const address = cleanText(raw.address, 500)

  const eventType = cleanText(raw.eventType, 80)
  const event = EVENTS.find((option) => option.id === eventType)
  if (!eventType) errors.eventType = 'Please select an event.'
  else if (!event) errors.eventType = 'Please select an event from the list.'

  const startDate = cleanText(raw.startDate, 10)
  const rawEndDate = cleanText(raw.endDate, 10)
  const eventMode: DateMode = event?.dateMode ?? (rawEndDate ? 'multi' : 'single')
  let endDate: string | undefined

  if (!event) {
    errors.startDate = 'Choose an event to see the date options.'
  } else if (!startDate) {
    errors.startDate = eventMode === 'multi' ? 'Please choose a start date.' : 'Please choose an event date.'
  } else if (!isValidDateString(startDate)) {
    errors.startDate = 'Please choose a valid date.'
  } else if (startDate < today) {
    errors.startDate = 'Please choose today or a future date.'
  }

  if (event?.dateMode === 'multi') {
    if (!rawEndDate) {
      errors.endDate = 'Please choose an end date.'
    } else if (!isValidDateString(rawEndDate)) {
      errors.endDate = 'Please choose a valid end date.'
    } else if (isValidDateString(startDate) && rawEndDate <= startDate) {
      errors.endDate = 'End date must be after the start date.'
    } else {
      endDate = rawEndDate
    }
  }

  const rawAreas = Array.isArray(raw.areas) ? raw.areas : []
  const requested = Array.from(
    new Set(rawAreas.filter((item): item is string => typeof item === 'string')),
  )
  const knownIds = new Set(AREAS.map((area) => area.id))
  const unknown = requested.filter((item) => !knownIds.has(item as AreaId))

  let areas = requested.filter((item): item is AreaId => knownIds.has(item as AreaId))
  if (areas.includes('grand-hall') && !areas.includes('main-dining')) {
    areas = [...areas, 'main-dining']
  }
  // Main dining is a bundled inclusion, not a standalone request.
  const standaloneAreas = areas.filter((id) => id !== 'main-dining')
  if (!requested.length) errors.areas = 'Choose at least one area.'
  else if (unknown.length) errors.areas = 'Choose areas from the list.'
  else if (!standaloneAreas.length || (areas.includes('main-dining') && !areas.includes('grand-hall'))) {
    errors.areas = 'The Main Dining Area is included with the Grand Convention Hall.'
  }

  const guestsRaw = typeof raw.guests === 'number' ? raw.guests : Number(String(raw.guests ?? '').trim())
  const guests = Number.isFinite(guestsRaw) && Number.isInteger(guestsRaw) && guestsRaw > 0 ? guestsRaw : NaN
  if (!Number.isFinite(guests)) errors.guests = 'Enter the approximate number of guests as a whole number.'
  else if (guests > 1_000_000) errors.guests = 'Please enter a realistic guest count.'

  // Keep a stable order so summaries are predictable.
  const orderedAreas = AREAS.map((area) => area.id).filter((id) => areas.includes(id))

  if (Object.keys(errors).length) return { valid: false, errors }

  return {
    valid: true,
    errors,
    data: {
      fullName,
      ...(email ? { email } : {}),
      phone,
      ...(address ? { address } : {}),
      eventType,
      eventMode: event!.dateMode,
      startDate,
      ...(event!.dateMode === 'multi' && endDate ? { endDate } : {}),
      areas: orderedAreas,
      guests,
      requestKey: cleanRequestKey(raw.requestKey),
      source: cleanSource(raw.source),
    },
  }
}

/** Shared by the enquiry form and the API route. Deliberately only three fields. */
export function validateEnquiryRequest(input: unknown): ValidationResult<EnquiryData> {
  const errors: FieldErrors = {}
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>

  const fullName = validateName(raw.fullName, errors)
  const phone = validatePhone(raw.phone, errors)
  const message = cleanText(raw.message, 4000)

  if (!message) errors.message = 'Please tell us how we can help.'
  else if (message.length < 5) errors.message = 'Please add a little more detail to your message.'

  if (Object.keys(errors).length) return { valid: false, errors }

  return {
    valid: true,
    errors,
    data: {
      fullName,
      phone,
      message,
      requestKey: cleanRequestKey(raw.requestKey),
      source: cleanSource(raw.source),
    },
  }
}

export function describeAreas(areas: AreaId[]): string[] {
  return areas.map((id) => AREA_NAMES[id]).filter(Boolean)
}
