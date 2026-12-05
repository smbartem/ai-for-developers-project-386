import type { components } from '../../types/api.js'

type ErrorBody = components['schemas']['ErrorBody']
type ErrorCode = components['schemas']['ErrorCode']
type ErrorResponse = components['schemas']['ErrorResponse']

/**
 * Русские тексты ошибок API. Источник — контракт (`typespec/models.tsp`).
 */
export const ERROR_MESSAGES = {
  VALIDATION_FAILED: 'Проверьте поля формы.',
  NOT_FOUND: 'Запрос не найден.',
  SLOT_TAKEN: 'Это время уже занято. Выберите другой слот.',
  SLOT_UNAVAILABLE: 'Это время недоступно для записи. Выберите другое.',
  INTERNAL_ERROR: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
  SERVICE_UNAVAILABLE: 'Сервис временно недоступен, попробуйте ещё раз.',
} as const satisfies Record<ErrorCode, string>

/**
 * HTTP-статусы, соответствующие кодам ошибок контракта.
 */
export const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  NOT_FOUND: 404,
  SLOT_TAKEN: 409,
  SLOT_UNAVAILABLE: 422,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const satisfies Record<ErrorCode, number>

export interface ApiErrorOptions {
  details?: Record<string, string>
}

/**
 * Ошибка API с HTTP-статусом и кодом из контракта.
 *
 * Текст берётся из каталога, поэтому маршруты не дублируют сообщения.
 * `details` сохраняются только для `VALIDATION_FAILED`.
 */
export class ApiError extends Error {
  readonly statusCode: number
  readonly code: ErrorCode
  readonly details?: Readonly<Record<string, string>>

  constructor(code: ErrorCode, { details }: ApiErrorOptions = {}) {
    super(ERROR_MESSAGES[code])
    this.name = 'ApiError'
    this.statusCode = ERROR_STATUS[code]
    this.code = code

    if (code === 'VALIDATION_FAILED' && details) {
      this.details = { ...details }
    }
  }
}

export function validationFailed(details: Record<string, string>): ApiError {
  return new ApiError('VALIDATION_FAILED', { details })
}

export function notFound(): ApiError {
  return new ApiError('NOT_FOUND')
}

export function slotTaken(): ApiError {
  return new ApiError('SLOT_TAKEN')
}

export function slotUnavailable(): ApiError {
  return new ApiError('SLOT_UNAVAILABLE')
}

export function internalError(): ApiError {
  return new ApiError('INTERNAL_ERROR')
}

export function serviceUnavailable(): ApiError {
  return new ApiError('SERVICE_UNAVAILABLE')
}

/**
 * Собирает конверт ошибки, не пропуская `details` за пределы `VALIDATION_FAILED`.
 */
export function toErrorResponse(error: ApiError): ErrorResponse {
  const body: ErrorBody = {
    code: error.code,
    message: ERROR_MESSAGES[error.code],
  }

  if (error.code === 'VALIDATION_FAILED' && error.details) {
    body.details = { ...error.details }
  }

  return { error: body }
}
