import type { components } from '../../../types/api.js'

type ErrorCode = components['schemas']['ErrorCode']

/** Код ошибки из контракта либо запасной код для нераспознанного ответа. */
export type ApiErrorCode = ErrorCode | 'UNKNOWN_ERROR'

export interface ApiErrorOptions {
  code: ApiErrorCode
  message: string
  status: number
  details?: Record<string, string>
}

/** Ошибка API: не-2xx ответ с кодом из контракта. */
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly details?: Record<string, string>

  constructor({ code, message, status, details }: ApiErrorOptions) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

/** Сбой транспорта: fetch отклонил запрос. */
export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super('Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.', { cause })
    this.name = 'NetworkError'
  }
}
