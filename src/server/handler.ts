import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { validateBookingRequest, validateEnquiryRequest } from '../shared/lib/validation.ts'
import type { BookingData, EnquiryData } from '../shared/lib/validation.ts'

const MAX_BODY_BYTES = 100_000
const DATA_DIR = path.resolve(process.cwd(), 'data')

type RequestKind = 'booking' | 'enquiry'

interface StoredRequest {
  id: string
  type: RequestKind
  status: 'new'
  createdAt: string
  requestKey?: string
  [key: string]: unknown
}

const FILES: Record<RequestKind, string> = {
  booking: 'booking-requests.json',
  enquiry: 'enquiries.json',
}

const SUCCESS_MESSAGE: Record<RequestKind, string> = {
  booking: 'We received your request and will call to check your date.',
  enquiry: 'Thank you. Our team will call you back.',
}

let writeQueue: Promise<void> = Promise.resolve()

class HttpError extends Error {
  status: number
  errors: Record<string, string>

  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > MAX_BODY_BYTES) throw new HttpError(413, 'Your request is too large to send.')
    chunks.push(buffer)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'The request could not be read. Please try again.')
  }
}

async function readStore(kind: RequestKind): Promise<StoredRequest[]> {
  const file = path.join(DATA_DIR, FILES[kind])
  try {
    const raw = await readFile(file, 'utf8')
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as StoredRequest[]) : []
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    // A corrupted inbox must not be silently overwritten.
    throw new HttpError(500, 'The request inbox is unavailable right now. Please try again shortly.')
  }
}

async function writeStore(kind: RequestKind, records: StoredRequest[]) {
  await mkdir(DATA_DIR, { recursive: true })
  const file = path.join(DATA_DIR, FILES[kind])
  const temp = `${file}.${process.pid}.tmp`
  await writeFile(temp, `${JSON.stringify(records, null, 2)}\n`, 'utf8')
  await rename(temp, file)
}

function makeId(kind: RequestKind): string {
  const prefix = kind === 'booking' ? 'BK' : 'EQ'
  return `${prefix}-${randomUUID().slice(0, 8).toUpperCase()}`
}

async function saveRequest(
  kind: RequestKind,
  payload: BookingData | EnquiryData,
): Promise<{ record: StoredRequest; duplicate: boolean }> {
  let result: { record: StoredRequest; duplicate: boolean } | undefined
  let failure: unknown

  writeQueue = writeQueue.then(async () => {
    try {
      const records = await readStore(kind)
      if (payload.requestKey) {
        const existing = records.find((record) => record.requestKey === payload.requestKey)
        if (existing) {
          result = { record: existing, duplicate: true }
          return
        }
      }

      const record: StoredRequest = {
        id: makeId(kind),
        type: kind,
        status: 'new',
        createdAt: new Date().toISOString(),
        source: payload.source || 'website',
        ...(payload.requestKey ? { requestKey: payload.requestKey } : {}),
        payload,
      }
      records.push(record)
      await writeStore(kind, records)
      result = { record, duplicate: false }
    } catch (error) {
      failure = error
    }
  })

  await writeQueue
  if (failure) throw failure
  if (!result) throw new HttpError(500, 'We could not save your request. Please try again.')
  return result
}

async function handlePost(kind: RequestKind, req: IncomingMessage, res: ServerResponse) {
  const body = await readJsonBody(req)

  const validation = kind === 'booking' ? validateBookingRequest(body) : validateEnquiryRequest(body)
  if (!validation.valid || !validation.data) {
    sendJson(res, 422, {
      ok: false,
      error: 'Please check the highlighted fields and try again.',
      errors: validation.errors,
    })
    return
  }

  const { record, duplicate } = await saveRequest(kind, validation.data)
  sendJson(res, duplicate ? 200 : 201, {
    ok: true,
    id: record.id,
    message: SUCCESS_MESSAGE[kind],
  })
}

/**
 * Minimal request-intake API for local development and preview.
 * It validates on the server, deduplicates retries and stores requests in a JSON inbox.
 * It never checks, holds or blocks venue inventory.
 */
export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const route = url.pathname.replace(/\/+$/, '') || '/'

  const kind: RequestKind | null =
    route === '/api/booking-requests' ? 'booking' : route === '/api/enquiries' ? 'enquiry' : null

  if (!kind) {
    sendJson(res, 404, { ok: false, error: 'Not found.' })
    return
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' })
    return
  }

  try {
    await handlePost(kind, req, res)
  } catch (error) {
    if (error instanceof HttpError) {
      sendJson(res, error.status, { ok: false, error: error.message, errors: error.errors })
      return
    }
    sendJson(res, 500, {
      ok: false,
      error: 'We could not save your request right now. Please try again in a moment.',
    })
  }
}
