import { randomUUID } from 'node:crypto'
import type { FastifyPluginAsync } from 'fastify'

import type { components } from '../../../types/api.js'
import {
  countUpcomingBookings,
  createBooking,
  selectUpcomingBookings,
  toApiBooking,
} from '../db/bookings.js'
import {
  getSlotUnavailabilityReason,
  normalizeGuestEmail,
  normalizeGuestName,
  validateGuestFields,
} from '../domain/booking.js'
import { MOSCOW_TIME_ZONE } from '../domain/time.js'
import { slotTaken, slotUnavailable, validationFailed } from '../errors.js'
import {
  bookingSchema,
  bookingsResponseSchema,
  createBookingRequestSchema,
  errorResponseSchema,
} from '../schemas.js'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']

const DEFAULT_PAGE_LIMIT = 50
const MAX_PAGE_LIMIT = 200
const INTEGER_PATTERN = /^-?\d+$/

const BOOKING_FIELDS = new Set(['startsAt', 'guestName', 'guestEmail'])
const ISO_UTC_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

interface CreateBookingInput {
  readonly startsAt: number
  readonly guestName: string
  readonly guestEmail: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readStartsAt(raw: unknown, details: Record<string, string>): number | undefined {
  if (typeof raw !== 'string' || raw.length === 0) {
    details.startsAt = 'Укажите время.'
    return undefined
  }

  const startsAt = Date.parse(raw)

  if (!ISO_UTC_DATETIME_PATTERN.test(raw) || !Number.isFinite(startsAt)) {
    details.startsAt = 'Укажите корректное время.'
    return undefined
  }

  return startsAt
}

/**
 * Проверяет тело `POST /api/bookings` и нормализует поля Гостя.
 *
 * Схема проверяется раньше доменных правил: все ошибки полей собираются в карту
 * `details`, чтобы клиент подсветил их одним ответом `400`.
 */
function parseCreateBooking(body: unknown): CreateBookingInput {
  const source = isRecord(body) ? body : {}
  const details: Record<string, string> = {}

  for (const field of Object.keys(source)) {
    if (!BOOKING_FIELDS.has(field)) {
      details[field] = 'Неизвестное поле.'
    }
  }

  const startsAt = readStartsAt(source.startsAt, details)
  const guestName = typeof source.guestName === 'string' ? source.guestName : ''
  const guestEmail = typeof source.guestEmail === 'string' ? source.guestEmail : ''
  Object.assign(details, validateGuestFields({ guestName, guestEmail }))

  if (startsAt === undefined || Object.keys(details).length > 0) {
    throw validationFailed(details)
  }

  return {
    startsAt,
    guestName: normalizeGuestName(guestName),
    guestEmail: normalizeGuestEmail(guestEmail),
  }
}

function readIntegerQuery(value: unknown): number | null {
  if (typeof value !== 'string' || !INTEGER_PATTERN.test(value)) {
    return null
  }

  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function parseListQuery(query: unknown): { limit: number; offset: number } {
  const source = isRecord(query) ? query : {}
  const details: Record<string, string> = {}

  const limit = source.limit === undefined ? DEFAULT_PAGE_LIMIT : readIntegerQuery(source.limit)
  if (limit === null || limit < 1 || limit > MAX_PAGE_LIMIT) {
    details.limit = 'Укажите целое число от 1 до 200.'
  }

  const offset = source.offset === undefined ? 0 : readIntegerQuery(source.offset)
  if (offset === null || offset < 0) {
    details.offset = 'Укажите целое число не меньше 0.'
  }

  if (limit === null || offset === null || Object.keys(details).length > 0) {
    throw validationFailed(details)
  }

  return { limit, offset }
}

const listResponseSchema = {
  response: {
    200: bookingsResponseSchema,
    400: errorResponseSchema,
    500: errorResponseSchema,
    503: errorResponseSchema,
  },
}

const createResponseSchema = {
  body: createBookingRequestSchema,
  response: {
    200: bookingSchema,
    201: bookingSchema,
    400: errorResponseSchema,
    409: errorResponseSchema,
    422: errorResponseSchema,
    503: errorResponseSchema,
  },
}

export const bookingRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/bookings',
    { schema: listResponseSchema },
    async (request): Promise<BookingsResponse> => {
      const { limit, offset } = parseListQuery(request.query)
      const nowMs = app.now()

      return {
        items: selectUpcomingBookings(app.db, { nowMs, limit, offset }).map(toApiBooking),
        total: countUpcomingBookings(app.db, nowMs),
        limit,
        offset,
        timezone: MOSCOW_TIME_ZONE,
      }
    },
  )

  app.post(
    '/bookings',
    { schema: createResponseSchema, attachValidation: true },
    async (request, reply): Promise<Booking> => {
      if (request.validationError !== undefined) {
        // Схема Fastify не собирает русские details по всем полям сразу, поэтому
        // канонический разбор тела остаётся в parseCreateBooking.
        request.log.info({ err: request.validationError }, 'booking body rejected by schema')
      }

      const input = parseCreateBooking(request.body)
      const reason = getSlotUnavailabilityReason(app.now(), input.startsAt)

      if (reason !== null) {
        request.log.info({ startsAt: input.startsAt, reason }, 'slot unavailable')
        throw slotUnavailable()
      }

      const booking = {
        id: randomUUID(),
        startsAt: input.startsAt,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        createdAt: app.now(),
      }

      const result = createBooking(app.db, booking)

      if (result.outcome === 'conflict') {
        throw slotTaken()
      }

      reply.status(result.outcome === 'created' ? 201 : 200)

      return toApiBooking(result.booking)
    },
  )
}
