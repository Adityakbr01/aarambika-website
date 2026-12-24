import { AREAS, EVENTS } from './site.ts'

export type Kind = 'booking' | 'enquire'
export type RequestData = {
  name: string
  phone: string
  email?: string
  address?: string
  message?: string
  eventId?: string
  startDate?: string
  endDate?: string
  areaIds?: string[]
  guests?: number
}
export type Errors = Partial<Record<keyof RequestData, string>>

export function todayInBengaluru(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(now)
}

export function nextDay(date: string) {
  return new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10)
}

function isDate(value: string) {
  return /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value
}

export function includeDining(choices: string[]) {
  const ids = new Set(choices)
  for (const area of AREAS) {
    if (area.includedWith && ids.has(area.includedWith)) ids.add(area.id)
  }
  return Array.from(ids)
}

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

// Only return fields belonging to this request and its final event selection.
export function validate(kind: Kind, input: RequestData, today = todayInBengaluru()) {
  const errors: Errors = {}
  const name = clean(input.name)
  const phone = clean(input.phone)
  const data: RequestData = { name, phone }
  if (!name || name.length > 150) errors.name = 'Enter your full name.'
  const compact = phone.replace(/[\s()-]/g, '')
  if (phone.length > 36 || !/^(?:\+[1-9]\d{7,14}|\d{10,15})$/.test(compact)
    || (compact.startsWith('+91') && !/^\+91\d{10}$/.test(compact))) {
    errors.phone = 'Enter a full phone number, including the country code.'
  }
  if (kind === 'enquire') {
    data.message = clean(input.message)
    if (!data.message || data.message.length > 2000) errors.message = 'Enter a message of up to 2,000 characters.'
    return { data, errors }
  }
  data.email = clean(input.email)
  if (data.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254)) {
    errors.email = 'Please check your email address.'
  }
  data.address = clean(input.address)
  if (data.address.length > 500) errors.address = 'Keep your address under 500 characters.'
  const event = EVENTS.find(item => item.id === input.eventId)
  if (!event) errors.eventId = 'Select an event.'
  else {
    data.eventId = event.id
    data.startDate = clean(input.startDate)
    if (!isDate(data.startDate) || data.startDate < today) errors.startDate = 'Choose today or a future date in Bengaluru.'
    if (event.dateMode === 'multi') {
      data.endDate = clean(input.endDate)
      if (!isDate(data.endDate) || data.endDate <= data.startDate) errors.endDate = 'Choose an end date after the start date.'
    }
  }
  const ids = Array.isArray(input.areaIds) ? input.areaIds : []
  data.areaIds = includeDining(ids)
  if (!ids.length || ids.some(id => !AREAS.some(area => area.id === id))) {
    errors.areaIds = 'Choose at least one area.'
  } else if (!AREAS.some(area => area.standalone && ids.includes(area.id))) {
    errors.areaIds = 'Choose the hall or a rooftop space for this add-on.'
  }
  data.guests = input.guests
  if (!Number.isSafeInteger(input.guests) || !input.guests || input.guests < 1) {
    errors.guests = 'Enter a positive whole number.'
  }
  return { data, errors }
}
