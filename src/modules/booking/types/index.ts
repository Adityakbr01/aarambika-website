import type { AreaId } from '../../../shared/content/site'
import type { BookingData } from '../../../shared/lib/validation'

export interface BookingFormValues {
  fullName: string
  email: string
  phone: string
  address: string
  eventType: string
  startDate: string
  endDate: string
  areas: AreaId[]
  guests: string
}

export type BookingStatus = 'idle' | 'submitting' | 'success' | 'error'

export interface BookingResult {
  id: string
  message: string
  data: BookingData
}

/** Router state accepted by `/booking`; kept out of the URL on purpose. */
export interface BookingRouteState {
  source?: string
  eventTypeId?: string
}
