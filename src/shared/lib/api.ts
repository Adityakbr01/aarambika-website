export class ApiError extends Error {
  errors: Record<string, string>
  status: number

  constructor(message: string, status: number, errors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export interface ApiSuccess {
  ok: true
  id: string
  message: string
}

/** Shared JSON POST helper used by each feature module's own api client. */
export async function postJson<T extends object>(path: string, payload: T): Promise<ApiSuccess> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError('We could not reach the server. Please check your connection and try again.', 0)
  }

  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    // Handled below with a friendly fallback.
  }

  const data = (body && typeof body === 'object' ? body : {}) as {
    ok?: boolean
    id?: string
    message?: string
    error?: string
    errors?: Record<string, string>
  }

  if (!response.ok || !data.ok) {
    throw new ApiError(
      data.error || 'Something went wrong while sending your request. Please try again.',
      response.status,
      data.errors || {},
    )
  }

  return {
    ok: true,
    id: data.id || '',
    message: data.message || 'Request received.',
  }
}
