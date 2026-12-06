import createClient from 'openapi-fetch'
import type { components, operations, paths } from '../../../types/api.js'
import { ApiError, NetworkError } from './errors'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']
type CreateBookingRequest = components['schemas']['CreateBookingRequest']
type ErrorCode = components['schemas']['ErrorCode']
type SlotsResponse = components['schemas']['SlotsResponse']

export type BookingsQuery = NonNullable<operations['listBookings']['parameters']['query']>

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface ApiClientOptions {
  /** Внедряемый fetch; по умолчанию используется `globalThis.fetch`. */
  fetchImpl?: FetchLike
  /** База API без завершающего слэша; по умолчанию `/api`. */
  basePath?: string
}

const DEFAULT_BASE_PATH = '/api'

const errorCodes = new Set<ErrorCode>([
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'SLOT_TAKEN',
  'SLOT_UNAVAILABLE',
  'INTERNAL_ERROR',
  'SERVICE_UNAVAILABLE',
])

const fallbackErrors = new Map<number, { code: ErrorCode; message: string }>([
  [400, { code: 'VALIDATION_FAILED', message: 'Проверьте поля формы.' }],
  [404, { code: 'NOT_FOUND', message: 'Запрос не найден.' }],
  [409, { code: 'SLOT_TAKEN', message: 'Это время уже занято. Выберите другой слот.' }],
  [422, { code: 'SLOT_UNAVAILABLE', message: 'Это время недоступно для записи. Выберите другое.' }],
  [500, { code: 'INTERNAL_ERROR', message: 'Не удалось выполнить запрос. Попробуйте ещё раз.' }],
  [
    503,
    { code: 'SERVICE_UNAVAILABLE', message: 'Сервис временно недоступен, попробуйте ещё раз.' },
  ],
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && errorCodes.has(value as ErrorCode)
}

function isErrorDetails(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'string')
}

/** Собирает `ApiError` из уже разобранного тела ошибки `openapi-fetch`. */
function apiErrorFrom(status: number, payload: unknown): ApiError {
  const fallback = fallbackErrors.get(status) ?? {
    code: 'UNKNOWN_ERROR' as const,
    message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
  }

  const envelope = isRecord(payload) && isRecord(payload.error) ? payload.error : undefined

  return new ApiError({
    code: envelope !== undefined && isErrorCode(envelope.code) ? envelope.code : fallback.code,
    message:
      envelope !== undefined &&
      typeof envelope.message === 'string' &&
      envelope.message.trim() !== ''
        ? envelope.message
        : fallback.message,
    status,
    details:
      envelope !== undefined && isErrorDetails(envelope.details) ? envelope.details : undefined,
  })
}

/**
 * Переводит заголовки `Request` в plain-объект с привычными именами
 * (`content-type` → `Content-Type`).
 */
function toPlainHeaders(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {}

  headers.forEach((value, name) => {
    result[
      name.replace(
        /(^|-)([a-z])/g,
        (_match, dash: string, letter: string) => `${dash}${letter.toUpperCase()}`,
      )
    ] = value
  })

  return result
}

/** Заменяет контрактный префикс `/api` на настроенный `basePath`. */
function toApiPath(absoluteUrl: string, basePath: string): string {
  const url = new URL(absoluteUrl)
  const path = `${url.pathname}${url.search}`

  return basePath === DEFAULT_BASE_PATH ? path : path.replace(/^\/api/, basePath)
}

/** Вызывает `fetchImpl` в старом формате `(url, init)` и оборачивает отказ в `NetworkError`. */
async function callFetch(fetchImpl: FetchLike, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchImpl(url, init)
  } catch (cause) {
    throw new NetworkError(cause)
  }
}

/**
 * Адаптер между `openapi-fetch`, который передаёт `Request`, и текущим швом `fetchImpl`
 * `(relativeUrl, { method, headers, body })`. Для GET/HEAD `fetchImpl` вызывается синхронно,
 * чтобы page-level тесты успевали перехватить запрос сразу после `render`.
 */
function createFetchAdapter(
  fetchImpl: FetchLike,
  basePath: string,
): (request: Request) => Promise<Response> {
  return (request) => {
    const url = toApiPath(request.url, basePath)
    const headers = toPlainHeaders(request.headers)

    if (request.method === 'GET' || request.method === 'HEAD') {
      // Синхронный вызов для GET/HEAD: page-level тесты перехватывают запрос
      // сразу после `render`, до первой микрозадачи.
      return callFetch(fetchImpl, url, { method: request.method, headers })
    }

    return request
      .text()
      .then((body) => callFetch(fetchImpl, url, { method: request.method, headers, body }))
  }
}

function createApiClient(options: ApiClientOptions) {
  const basePath = (options.basePath ?? DEFAULT_BASE_PATH).replace(/\/+$/, '')
  const fetchImpl = options.fetchImpl ?? globalThis.fetch

  return createClient<paths>({
    baseUrl: globalThis.location?.origin ?? 'http://localhost',
    fetch: createFetchAdapter(fetchImpl, basePath),
  })
}

interface FetchResult<T> {
  data?: T
  error?: unknown
  response: Response
}

async function readResponse<T>(result: FetchResult<T>): Promise<T> {
  if (!result.response.ok) {
    throw apiErrorFrom(result.response.status, result.error)
  }

  return result.data as T
}

export async function getSlots(options: ApiClientOptions = {}): Promise<SlotsResponse> {
  const client = createApiClient(options)
  return readResponse(await client.GET('/api/slots'))
}

export async function createBooking(
  input: CreateBookingRequest,
  options: ApiClientOptions = {},
): Promise<Booking> {
  const client = createApiClient(options)
  return readResponse(await client.POST('/api/bookings', { body: input }))
}

export async function getBookings(
  params: BookingsQuery = {},
  options: ApiClientOptions = {},
): Promise<BookingsResponse> {
  const client = createApiClient(options)
  return readResponse(await client.GET('/api/bookings', { params: { query: params } }))
}
