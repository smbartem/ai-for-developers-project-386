import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'

import { resolveDatabasePath } from './config.js'
import { openDatabase } from './db/database.js'
import { migrate } from './db/migrations.js'
import { isSqliteBusyError } from './db/transactions.js'
import { ApiError, internalError, notFound, serviceUnavailable, toErrorResponse } from './errors.js'
import { bookingRoutes } from './routes/bookings.js'
import { healthRoutes } from './routes/health.js'
import { slotsRoutes } from './routes/slots.js'

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger'> & {
  now?: () => number
  dbPath?: string
}

declare module 'fastify' {
  interface FastifyInstance {
    db: DatabaseSync
    now: () => number
  }
}

function isApiRequest(url: string): boolean {
  const path = url.split('?', 1)[0] ?? ''
  return path === '/api' || path.startsWith('/api/')
}

export async function buildApp({
  logger = true,
  now = Date.now,
  dbPath = resolveDatabasePath(),
}: BuildAppOptions = {}): Promise<FastifyInstance> {
  const db = openDatabase(dbPath)

  try {
    migrate(db)
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }

  try {
    const app = Fastify({ logger })

    app.decorate('db', db)
    app.decorate('now', now)
    app.addHook('onClose', async () => {
      if (db.isOpen) {
        db.close()
      }
    })

    app.addHook('onSend', async (request, reply, payload) => {
      if (isApiRequest(request.url)) {
        reply.header('Cache-Control', 'no-store')
      }

      return payload
    })

    app.setErrorHandler((error, request, reply) => {
      if (error instanceof ApiError) {
        return reply.status(error.statusCode).send(toErrorResponse(error))
      }

      if (isSqliteBusyError(error)) {
        request.log.warn({ err: error }, 'database is busy')

        const fallback = serviceUnavailable()
        return reply.status(fallback.statusCode).send(toErrorResponse(fallback))
      }

      request.log.error({ err: error }, 'unhandled request error')

      const fallback = internalError()
      return reply.status(fallback.statusCode).send(toErrorResponse(fallback))
    })

    app.setNotFoundHandler((_request, reply) => {
      const error = notFound()
      return reply.status(error.statusCode).send(toErrorResponse(error))
    })

    await app.register(bookingRoutes, { prefix: '/api' })
    await app.register(healthRoutes, { prefix: '/api' })
    await app.register(slotsRoutes, { prefix: '/api' })

    return app
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }
}
