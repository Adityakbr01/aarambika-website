import { postJson, type ApiSuccess } from '../../../shared/lib/api'
import type { EnquiryData } from '../../../shared/lib/validation'

/** Sends a short enquiry to the local API. The server re-validates every field. */
export function submitEnquiry(payload: EnquiryData): Promise<ApiSuccess> {
  return postJson('/api/enquiries', payload)
}
