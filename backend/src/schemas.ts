/**
 * JSON-схемы Fastify, написанные руками по OpenAPI.
 *
 * Схемы описывают формы запросов и ответов контракта; доменные проверки и
 * русские тексты ошибок остаются в маршрутах. Ответы сериализуются по этим
 * схемам, поэтому все поля контракта перечислены явно.
 */

const dateTimeSchema = { type: 'string', format: 'date-time' }
const plainDateSchema = { type: 'string', format: 'date' }
const timezoneSchema = { type: 'string' }

const slotStatusSchema = {
  type: 'string',
  enum: ['available', 'taken'],
}

const slotSchema = {
  type: 'object',
  required: ['startsAt', 'endsAt', 'status'],
  properties: {
    startsAt: dateTimeSchema,
    endsAt: dateTimeSchema,
    status: slotStatusSchema,
  },
  additionalProperties: false,
}

const slotDaySchema = {
  type: 'object',
  required: ['date', 'slots'],
  properties: {
    date: plainDateSchema,
    slots: { type: 'array', items: slotSchema },
  },
  additionalProperties: false,
}

export const healthResponseSchema = {
  type: 'object',
  required: ['status'],
  properties: {
    status: { type: 'string', enum: ['ok'] },
  },
  additionalProperties: false,
}

export const slotsResponseSchema = {
  type: 'object',
  required: ['timezone', 'days'],
  properties: {
    timezone: timezoneSchema,
    days: { type: 'array', items: slotDaySchema },
  },
  additionalProperties: false,
}

export const bookingSchema = {
  type: 'object',
  required: ['id', 'startsAt', 'endsAt', 'guestName', 'guestEmail', 'createdAt'],
  properties: {
    id: { type: 'string' },
    startsAt: dateTimeSchema,
    endsAt: dateTimeSchema,
    guestName: { type: 'string' },
    guestEmail: { type: 'string' },
    createdAt: dateTimeSchema,
  },
  additionalProperties: false,
}

export const bookingsResponseSchema = {
  type: 'object',
  required: ['items', 'total', 'limit', 'offset', 'timezone'],
  properties: {
    items: { type: 'array', items: bookingSchema },
    total: { type: 'integer' },
    limit: { type: 'integer' },
    offset: { type: 'integer' },
    timezone: timezoneSchema,
  },
  additionalProperties: false,
}

export const createBookingRequestSchema = {
  type: 'object',
  required: ['startsAt', 'guestName', 'guestEmail'],
  properties: {
    startsAt: dateTimeSchema,
    guestName: { type: 'string', minLength: 1, maxLength: 100 },
    guestEmail: {
      type: 'string',
      minLength: 3,
      maxLength: 254,
      pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
    },
  },
  additionalProperties: false,
}

export const errorResponseSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: {
          type: 'string',
          enum: [
            'VALIDATION_FAILED',
            'NOT_FOUND',
            'SLOT_TAKEN',
            'SLOT_UNAVAILABLE',
            'INTERNAL_ERROR',
            'SERVICE_UNAVAILABLE',
          ],
        },
        message: { type: 'string' },
        details: {
          type: 'object',
          additionalProperties: { type: 'string' },
        },
      },
      additionalProperties: false,
    },
  },
  additionalProperties: false,
}
