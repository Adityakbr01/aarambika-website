import type { EnquiryData } from '../../../shared/lib/validation'

export interface EnquiryFormValues {
  fullName: string
  phone: string
  message: string
}

export type EnquiryStatus = 'idle' | 'submitting' | 'success' | 'error'

export interface EnquiryResult {
  id: string
  message: string
  data: EnquiryData
}

/** Router state accepted by `/enquire`; never placed in the URL. */
export interface EnquiryRouteState {
  message?: string
  source?: string
}
