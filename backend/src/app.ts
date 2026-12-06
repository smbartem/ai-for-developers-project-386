import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'

import { AjvCompiler } from '@fastify/ajv-compiler'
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
import type { RouteHandlers } from './route-handlers.js'
import { createCreateBookingHandler, createListBookingsHandler } from './routes/bookings.js'
import { readHealth } from './routes/health.js'
import { createListSlotsHandler } from './routes/slots.js'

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

const OPENAPI_SPECIFICATION_URL = new URL('../../openapi/booking.openapi.json', import.meta.url)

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

interface FastifyValidationError {
  readonly code?: unknown
  readonly statusCode?: unknown
  readonly validationContext?: unknown
  readonly validation?: readonly { readonly instancePath?: unknown }[]
}

function isFastifyValidationError(error: unknown): error is FastifyValidationError {
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const { code, statusCode } = error as FastifyValidationError

  return (
    statusCode === 400 &&
    typeof code === 'string' &&
    (code.startsWith('FST_ERR_CTP_') || code === 'FST_ERR_VALIDATION')
  )
}

function fieldValidationMessage(field: string, context: unknown): string {
  if (context === 'querystring') {
    if (field === 'limit') {
      return 'Укажите целое число от 1 до 200.'
    }

    if (field === 'offset') {
      return 'Укажите целое число не меньше 0.'
    }
  }

  return 'Проверьте значение поля.'
}

/**
 * Переводит ошибку разбора тела или схемы Fastify в карту `details`.
 *
 * Битый JSON не содержит списка полей, поэтому получает ключ `body`.
 */
function validationDetails(error: FastifyValidationError): Record<string, string> {
  const details: Record<string, string> = {}

  for (const issue of error.validation ?? []) {
    const path = typeof issue.instancePath === 'string' ? issue.instancePath : ''
    const field = path.replace(/^\//, '') || 'body'
    details[field] = fieldValidationMessage(field, error.validationContext)
  }

  if (Object.keys(details).length === 0) {
    details.body = 'Не удалось прочитать тело запроса.'
  }

  return details
}

function createValidatorCompiler(): Parameters<FastifyInstance['setValidatorCompiler']>[0] {
  const strictValidator = AjvCompiler()(
    {},
    {
      customOptions: {
        coerceTypes: false,
        removeAdditional: false,
        useDefaults: false,
        allErrors: true,
      },
    },
  )
  const queryValidator = AjvCompiler()(
    {},
    {
      customOptions: {
        coerceTypes: true,
        removeAdditional: false,
        useDefaults: true,
        allErrors: true,
      },
    },
  )

  return ({ schema, httpPart }) =>
    httpPart === 'querystring' || httpPart === 'params'
      ? queryValidator({ schema: schema as Record<string, unknown>, httpPart })
      : strictValidator({ schema: schema as Record<string, unknown>, httpPart })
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

      if (isFastifyValidationError(error)) {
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

    app.setNotFoundHandler((_request, reply) => {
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
