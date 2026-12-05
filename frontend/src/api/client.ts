import type { components, operations } from '../../../types/api.js'
import { ApiError, NetworkError } from './errors'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']
type CreateBookingRequest = components['schemas']['CreateBookingRequest']
type ErrorCode = components['schemas']['ErrorCode']
type SlotsResponse = components['schemas']['SlotsResponse']

export type BookingsQuery = NonNullable<operations['Bookings_list']['parameters']['query']>

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface ApiClientOptions {
  /** Внедряемый fetch; по умолчанию используется `globalThis.fetch`. */
  fetchImpl?: FetchLike
  /** База API без завершающего слэша; по умолчанию `/api`. */
  basePath?: string
}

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

async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const fallback = fallbackErrors.get(response.status) ?? {
    code: 'UNKNOWN_ERROR' as const,
    message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
  }

  const text = await response.text()
  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    payload = undefined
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
    status: response.status,
    details:
      envelope !== undefined && isErrorDetails(envelope.details) ? envelope.details : undefined,
  })
}

async function request<T>(path: string, options: ApiClientOptions, init: RequestInit): Promise<T> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const basePath = (options.basePath ?? '/api').replace(/\/+$/, '')

  let response: Response
  try {
    response = await fetchImpl(`${basePath}${path}`, init)
  } catch (cause) {
    throw new NetworkError(cause)
  }

  if (!response.ok) {
    throw await apiErrorFromResponse(response)
  }

  return (await response.json()) as T
}

export async function getSlots(options: ApiClientOptions = {}): Promise<SlotsResponse> {
  return request<SlotsResponse>('/slots', options, { method: 'GET' })
}

export async function createBooking(
  input: CreateBookingRequest,
  options: ApiClientOptions = {},
): Promise<Booking> {
  return request<Booking>('/bookings', options, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

function buildBookingsQuery(params: BookingsQuery): string {
  const search = new URLSearchParams()

  if (params.limit !== undefined) {
    search.set('limit', String(params.limit))
  }

  if (params.offset !== undefined) {
    search.set('offset', String(params.offset))
  }

  const query = search.toString()
  return query === '' ? '' : `?${query}`
}

export async function getBookings(
  params: BookingsQuery = {},
  options: ApiClientOptions = {},
): Promise<BookingsResponse> {
  return request<BookingsResponse>(`/bookings${buildBookingsQuery(params)}`, options, {
    method: 'GET',
  })
}
