import { existsSync, readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import fastifyStatic from '@fastify/static'
import Fastify, {
  type FastifyInstance,
  type FastifyServerOptions,
  type RouteHandlerMethod,
  type RouteOptions,
} from 'fastify'
import openapiGlue, { type FastifyOpenapiGlueOptions } from 'fastify-openapi-glue'

import { resolveDatabasePath } from './config.js'
import { openDatabase } from './db/database.js'
import { migrate } from './db/migrations.js'
import { isSqliteBusyError } from './db/transactions.js'
import {
  ApiError,
  internalError,
  notFound,
  serviceUnavailable,
  toErrorResponse,
  validationFailed,
} from './errors.js'
import {
  createValidatorCompiler,
  isRequestValidationError,
  validationDetails,
} from './http/validation.js'
import type { RouteHandlers } from './route-handlers.js'
import { createCreateBookingHandler, createListBookingsHandler } from './routes/bookings.js'
import { readHealth } from './routes/health.js'
import { createListSlotsHandler } from './routes/slots.js'

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger'> & {
  now?: () => number
  dbPath?: string
  webRoot?: string
}

declare module 'fastify' {
  interface FastifyInstance {
    db: DatabaseSync
    now: () => number
  }
}

const OPENAPI_SPECIFICATION_URL = new URL('../../openapi/booking.openapi.json', import.meta.url)
const FRONTEND_DIST = fileURLToPath(new URL('../../frontend/dist', import.meta.url))

let specification: object | undefined

/**
 * Читает и кеширует OpenAPI-контракт.
 *
 * Путь `../../openapi/...` одинаково верен и для `src` (tsx/vitest), и для
 * `dist` (`backend/dist` → корень репозитория). При деплое одного `dist` без
 * каталога `openapi/` файл должен быть скопирован рядом.
 */
function loadOpenApiSpecification(): object {
  if (specification === undefined) {
    specification = JSON.parse(readFileSync(OPENAPI_SPECIFICATION_URL, 'utf8')) as object
  }

  return specification
}

function isApiRequest(url: string): boolean {
  const path = url.split('?', 1)[0] ?? ''
  return path === '/api' || path.startsWith('/api/')
}

/**
 * Путь клиентского маршрута SPA: не API и без расширения файла.
 *
 * Запрос отсутствующего ассета с расширением должен получить 404, а не
 * HTML-страницу с кодом 200.
 */
function isSpaPath(url: string): boolean {
  if (isApiRequest(url)) {
    return false
  }

  const path = url.split('?', 1)[0] ?? ''
  const lastSegment = path.slice(path.lastIndexOf('/') + 1)
  return !lastSegment.includes('.')
}

type HandlerByOperationId = {
  readonly [K in keyof RouteHandlers]: RouteHandlers[K]
}

function createOperationResolver(
  handlers: HandlerByOperationId,
): NonNullable<FastifyOpenapiGlueOptions['operationResolver']> {
  return (operationId) => {
    if (!(operationId in handlers)) {
      throw new Error(`Unknown operationId: ${operationId}`)
    }

    const handler = handlers[operationId as keyof RouteHandlers] as RouteHandlerMethod

    if (operationId === 'createBooking') {
      // Glue читает из резолвера частичный RouteOptions, но его тип требует
      // обязательные method и url. Рантайм использует только handler и флаги.
      return { handler, attachValidation: true } as RouteOptions
    }

    return handler
  }
}

export async function buildApp({
  logger = true,
  now = Date.now,
  dbPath = resolveDatabasePath(),
  webRoot = FRONTEND_DIST,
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
    const serveFrontend = existsSync(join(webRoot, 'index.html'))

    app.decorate('db', db)
    app.decorate('now', now)
    app.addHook('onClose', async () => {
      if (db.isOpen) {
        db.close()
      }
    })

    if (serveFrontend) {
      await app.register(fastifyStatic, { root: webRoot, index: ['index.html'] })
    }

    app.addHook('onSend', async (request, reply, payload) => {
      const contentType = String(reply.getHeader('content-type') ?? '')
      const isHtml = contentType.includes('text/html')

      if (isApiRequest(request.url) || isHtml) {
        reply.header('Cache-Control', 'no-store')
      }

      return payload
    })

    app.setErrorHandler((error, request, reply) => {
      if (error instanceof ApiError) {
        return reply.status(error.statusCode).send(toErrorResponse(error))
      }

      if (isRequestValidationError(error)) {
        request.log.info({ err: error }, 'request validation failed')

        const fallback = validationFailed(validationDetails(error))
        return reply.status(fallback.statusCode).send(toErrorResponse(fallback))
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

    app.setNotFoundHandler((request, reply) => {
      const isSpaRequest = request.method === 'GET' || request.method === 'HEAD'

      if (serveFrontend && isSpaRequest && isSpaPath(request.url)) {
        reply.header('Cache-Control', 'no-store')
        return reply.sendFile('index.html')
      }

      const error = notFound()
      return reply.status(error.statusCode).send(toErrorResponse(error))
    })

    // Свой компилятор ставится до регистрации маршрутов: glue переносит схемы
    // запроса из OpenAPI, а правила зависят от части запроса.
    app.setValidatorCompiler(createValidatorCompiler())

    const handlers: HandlerByOperationId = {
      readHealth,
      listSlots: createListSlotsHandler({ db, now }),
      listBookings: createListBookingsHandler({ db, now }),
      createBooking: createCreateBookingHandler({ db, now }),
    }

    await app.register(openapiGlue, {
      specification: loadOpenApiSpecification(),
      operationResolver: createOperationResolver(handlers),
    })

    return app
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }
}
