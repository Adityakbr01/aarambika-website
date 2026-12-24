import { postJson, type ApiSuccess } from '../../../shared/lib/api'
import type { BookingData } from '../../../shared/lib/validation'

/** Sends a booking request to the local API. The server re-validates every field. */
export function submitBookingRequest(payload: BookingData): Promise<ApiSuccess> {
  return postJson('/api/booking-requests', payload)
}
