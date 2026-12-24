import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react'
import { AREAS, EVENTS, type AreaId } from '../../../shared/content/site'
import { ApiError } from '../../../shared/lib/api'
import { prefersReducedMotion } from '../../../shared/lib/scroll'
import { createRequestKey } from '../../../shared/lib/utils'
import {
  todayInBengaluru,
  validateBookingRequest,
  type BookingData,
  type FieldErrors,
} from '../../../shared/lib/validation'
import { submitBookingRequest } from '../api/bookingApi'
import type { BookingFormValues, BookingResult, BookingStatus } from '../types'

const FIELD_ORDER = [
  'fullName',
  'email',
  'phone',
  'eventType',
  'startDate',
  'endDate',
  'areas',
  'guests',
] as const

const AREA_ORDER = AREAS.map((area) => area.id)

export function createInitialBookingValues(eventTypeId?: string | null): BookingFormValues {
  const match = EVENTS.find((event) => event.id === eventTypeId)
  return {
    fullName: '',
    email: '',
    phone: '',
    address: '',
    eventType: match?.id ?? '',
    startDate: '',
    endDate: '',
    areas: [],
    guests: '',
  }
}

function orderAreas(areas: AreaId[]): AreaId[] {
  return AREA_ORDER.filter((id) => areas.includes(id))
}

function toRawPayload(values: BookingFormValues, requestKey: string, source: string) {
  const guests = values.guests.trim()
  return {
    fullName: values.fullName,
    email: values.email,
    phone: values.phone,
    address: values.address,
    eventType: values.eventType,
    startDate: values.startDate,
    endDate: values.endDate,
    areas: values.areas,
    guests: guests === '' ? '' : Number(guests),
    requestKey,
    source,
  }
}

/** Moves focus to the first field with a validation error (ids are `booking-<field>`). */
function focusFirstError(errors: FieldErrors) {
  const first = FIELD_ORDER.find((key) => errors[key])
  if (!first || typeof document === 'undefined') return
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const node = document.getElementById(`booking-${first}`)
      if (!node) return
      node.focus({ preventScroll: true })
      node.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    })
  })
}

interface UseBookingFormOptions {
  source: string
  initialEventTypeId?: string | null
}

/**
 * Booking request state machine.
 * - Validates with the same `validateBookingRequest` the API uses.
 * - Reuses one request key for retries so a duplicate click or retry cannot create two requests.
 * - Never promises availability; success copy comes from the server response.
 */
export function useBookingForm({ source, initialEventTypeId }: UseBookingFormOptions) {
  const [values, setValues] = useState<BookingFormValues>(() =>
    createInitialBookingValues(initialEventTypeId),
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState<BookingStatus>('idle')
  const [formError, setFormError] = useState<string | null>(null)
  const [result, setResult] = useState<BookingResult | null>(null)

  const requestKeyRef = useRef(createRequestKey())
  const submittingRef = useRef(false)
  const minDate = useMemo(() => todayInBengaluru(), [])

  const selectedEvent = EVENTS.find((event) => event.id === values.eventType) ?? null
  const isMultiDay = selectedEvent?.dateMode === 'multi'

  const clearFieldError = useCallback((...keys: string[]) => {
    setErrors((prev) => {
      if (!keys.some((key) => key in prev)) return prev
      const next = { ...prev }
      for (const key of keys) delete next[key]
      return next
    })
    setFormError(null)
  }, [])

  const setField = useCallback(
    <K extends keyof BookingFormValues>(key: K, value: BookingFormValues[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }))
      clearFieldError(key)
    },
    [clearFieldError],
  )

  const setEventType = useCallback((eventId: string) => {
    setValues((prev) => {
      const event = EVENTS.find((option) => option.id === eventId)
      // Switching to a single-day occasion clears any end date left from a multi-day event.
      const endDate = event?.dateMode === 'multi' ? prev.endDate : ''
      return { ...prev, eventType: eventId, endDate }
    })
    setErrors((prev) => {
      if (!('eventType' in prev) && !('startDate' in prev) && !('endDate' in prev)) return prev
      const next = { ...prev }
      delete next.eventType
      delete next.startDate
      delete next.endDate
      return next
    })
    setFormError(null)
  }, [])

  const toggleArea = useCallback(
    (areaId: AreaId) => {
      // Main Dining is bundled with the Grand Convention Hall and cannot be toggled directly.
      if (areaId === 'main-dining') return
      setValues((prev) => {
        let areas = prev.areas
        if (areaId === 'grand-hall') {
          if (areas.includes('grand-hall')) {
            areas = areas.filter((id) => id !== 'grand-hall' && id !== 'main-dining')
          } else {
            areas = [...areas, 'grand-hall', 'main-dining']
          }
        } else if (areas.includes(areaId)) {
          areas = areas.filter((id) => id !== areaId)
        } else {
          areas = [...areas, areaId]
        }
        return { ...prev, areas: orderAreas(Array.from(new Set(areas))) }
      })
      clearFieldError('areas')
    },
    [clearFieldError],
  )

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (submittingRef.current) return

      const raw = toRawPayload(values, requestKeyRef.current, source)
      const check = validateBookingRequest(raw, minDate)
      if (!check.valid || !check.data) {
        setErrors(check.errors)
        setFormError('Please check the highlighted fields and try again.')
        setStatus('error')
        focusFirstError(check.errors)
        return
      }

      const payload: BookingData = check.data
      setErrors({})
      setFormError(null)
      setStatus('submitting')
      submittingRef.current = true

      try {
        const response = await submitBookingRequest(payload)
        setResult({ id: response.id, message: response.message, data: payload })
        setStatus('success')
      } catch (error) {
        if (error instanceof ApiError) {
          const fieldErrors = error.errors ?? {}
          const hasFieldErrors = Object.keys(fieldErrors).length > 0
          if (hasFieldErrors) {
            setErrors(fieldErrors)
            focusFirstError(fieldErrors)
          }
          setFormError(
            hasFieldErrors
              ? 'Please check the highlighted fields and try again.'
              : error.message,
          )
        } else {
          setFormError('Something went wrong while sending your request. Please try again.')
        }
        setStatus('error')
      } finally {
        submittingRef.current = false
      }
    },
    [minDate, source, values],
  )

  const reset = useCallback(() => {
    setValues(createInitialBookingValues(initialEventTypeId))
    setErrors({})
    setFormError(null)
    setResult(null)
    setStatus('idle')
    requestKeyRef.current = createRequestKey()
  }, [initialEventTypeId])

  return {
    values,
    errors,
    status,
    formError,
    result,
    minDate,
    selectedEvent,
    isMultiDay,
    setField,
    setEventType,
    toggleArea,
    handleSubmit,
    reset,
  }
}

export type BookingFormApi = ReturnType<typeof useBookingForm>
