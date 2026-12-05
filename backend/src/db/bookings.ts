import type { DatabaseSync } from 'node:sqlite'

import type { components } from '../../../types/api.js'
import { SLOT_DURATION_MS } from '../domain/slot-grid.js'

type Booking = components['schemas']['Booking']

/**
 * Строка таблицы `bookings` во внутреннем представлении.
 *
 * Время хранится в UTC epoch ms, `endsAt` не хранится и вычисляется при выдаче.
 */
export interface BookingRecord {
  readonly id: string
  readonly startsAt: number
  readonly guestName: string
  readonly guestEmail: string
  readonly createdAt: number
}

export function insertBooking(db: DatabaseSync, booking: BookingRecord): void {
  db.prepare(
    `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(booking.id, booking.startsAt, booking.guestName, booking.guestEmail, booking.createdAt)
}

export function toApiBooking(booking: BookingRecord): Booking {
  return {
    id: booking.id,
    startsAt: new Date(booking.startsAt).toISOString(),
    endsAt: new Date(booking.startsAt + SLOT_DURATION_MS).toISOString(),
    guestName: booking.guestName,
    guestEmail: booking.guestEmail,
    createdAt: new Date(booking.createdAt).toISOString(),
  }
}
