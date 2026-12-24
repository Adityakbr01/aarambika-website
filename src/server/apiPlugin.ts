import type { Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleApiRequest } from './handler.ts'

type NextFunction = (error?: unknown) => void
type Middleware = (req: IncomingMessage, res: ServerResponse, next: NextFunction) => void

function apiMiddleware(req: IncomingMessage, res: ServerResponse, next: NextFunction) {
  if (!req.url?.startsWith('/api/')) {
    next()
    return
  }
  void handleApiRequest(req, res)
}

/** Adds /api routes to both `vite` and `vite preview` without a separate dev server. */
export function aarambikaApi(): Plugin {
  const attach = (middlewares: { use: (handler: Middleware) => void }) => {
    middlewares.use(apiMiddleware)
  }
  return {
    name: 'aarambika-api',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}
