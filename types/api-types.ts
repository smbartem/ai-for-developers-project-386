/**
 * Удобные имена для типов из сгенерированного `types/api.d.ts`.
 *
 * Источник правды — TypeSpec; этот файл только псевдонимы.
 * Импортировать нужно как типы: `import type { Booking } from '.../types/api-types.js'`.
 */
import type { components, operations } from './api.js'

export type { components, operations }

export type Slot = components['schemas']['Slot']
export type SlotDay = components['schemas']['SlotDay']
export type SlotStatus = components['schemas']['SlotStatus']
export type SlotsResponse = components['schemas']['SlotsResponse']
export type Booking = components['schemas']['Booking']
export type CreateBookingRequest = components['schemas']['CreateBookingRequest']
export type BookingsResponse = components['schemas']['BookingsResponse']
export type HealthResponse = components['schemas']['HealthResponse']
export type ErrorResponse = components['schemas']['ErrorResponse']
export type ErrorBody = components['schemas']['ErrorBody']
export type ErrorCode = components['schemas']['ErrorCode']
