import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { validate } from '../src/constant/requests.ts'

export function inboxDir() {
  return process.env.AARAMBIKA_DATA_DIR || join(homedir(), '.aarambika')
}

function save(id: string, kind: string, source: string, body: string) {
  const dir = inboxDir()
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'requests.sqlite'))
  try {
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS requests(
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, source TEXT NOT NULL,
        received TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new'
      )`)
    const result = db.prepare('INSERT INTO requests(id,kind,source,received,payload) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .run(id, kind, source, new Date().toISOString(), body)
    if (result.changes) return 201
    const duplicate = db.prepare('SELECT 1 FROM requests WHERE id=? AND kind=? AND payload=?').get(id,kind,body)
    return duplicate ? 200 : 409
  } finally {
    db.close()
  }
}

export async function requests(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = req.url?.split('?')[0]
  if (path !== '/api/enquiries' && path !== '/api/booking-requests') return next()
  const send = (status: number, body: object = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'POST') return send(405)
  if (req.headers['sec-fetch-site'] === 'cross-site') return send(403)
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
  const kind = path === '/api/enquiries' ? 'enquire' : 'booking'
  try {
    let content = ''
    req.setEncoding('utf8')
    for await (const part of req) {
      content += part
      if (content.length > 16384) return send(413)
    }
    const input = JSON.parse(content)
    if (!input || typeof input.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(input.id)) return send(400)
    const { data, errors } = validate(kind, input)
    if (Object.keys(errors).length) return send(422, { errors })
    const source = typeof input.source === 'string' && /^\/[a-z/-]{0,50}$/.test(input.source) ? input.source : '/'
    const status = save(input.id, kind, source, JSON.stringify(data))
    return send(status, { saved: status !== 409 })
  } catch (error) {
    return send(error instanceof SyntaxError ? 400 : 503)
  }
}
