import type { DatabaseSync } from 'node:sqlite'

import type { components } from '../../../types/api.js'
import { intervalsOverlap } from '../domain/booking.js'
import { SLOT_DURATION_MS } from '../domain/slot-grid.js'
import { runImmediateTransaction } from './transactions.js'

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

export interface UpcomingBookingsQuery {
  readonly nowMs: number
  readonly limit: number
  readonly offset: number
}

interface BookingRow {
  readonly id: string
  readonly starts_at: number
  readonly guest_name: string
  readonly guest_email: string
  readonly created_at: number
}

export function countUpcomingBookings(db: DatabaseSync, nowMs: number): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM bookings WHERE starts_at > ?').get(nowMs)

  return Number(row?.count ?? 0)
}

function toBookingRecord(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    startsAt: row.starts_at,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    createdAt: row.created_at,
  }
}

/**
 * Возвращает Запись, интервал которой пересекается с интервалом кандидата.
 *
 * SQL отбирает кандидатов по полуоткрытому правилу `start < end₂ AND end > start₂`,
 * а доменная функция подтверждает пересечение на уже вычисленных `endsAt`.
 */
function findOverlappingBooking(db: DatabaseSync, startsAt: number): BookingRecord | undefined {
  const endsAt = startsAt + SLOT_DURATION_MS
  const rows = db
    .prepare(
      `SELECT id, starts_at, guest_name, guest_email, created_at
       FROM bookings
       WHERE starts_at < ? AND starts_at + ? > ?
       ORDER BY starts_at ASC`,
    )
    .all(endsAt, SLOT_DURATION_MS, startsAt) as unknown as BookingRow[]

  return rows
    .map(toBookingRecord)
    .find((row) =>
      intervalsOverlap(
        { start: row.startsAt, end: row.startsAt + SLOT_DURATION_MS },
        { start: startsAt, end: endsAt },
      ),
    )
}

export function selectUpcomingBookings(
  db: DatabaseSync,
  { nowMs, limit, offset }: UpcomingBookingsQuery,
): BookingRecord[] {
  const rows = db
    .prepare(
      `SELECT id, starts_at, guest_name, guest_email, created_at
       FROM bookings
       WHERE starts_at > ?
       ORDER BY starts_at ASC, id ASC
       LIMIT ? OFFSET ?`,
    )
    .all(nowMs, limit, offset)

  return rows.map((row) => toBookingRecord(row as unknown as BookingRow))
}

export function insertBooking(db: DatabaseSync, booking: BookingRecord): void {
  db.prepare(
    `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(booking.id, booking.startsAt, booking.guestName, booking.guestEmail, booking.createdAt)
}

/**
 * Результат атомарного создания Записи.
 *
 * `existing` — повтор того же Слота с тем же email, `conflict` — Слот занят
 * другим Гостем.
 */
export type CreateBookingResult =
  | { readonly outcome: 'created' | 'existing'; readonly booking: BookingRecord }
  | { readonly outcome: 'conflict' }

/**
 * Проверяет Слот и вставляет Запись в одной транзакции `BEGIN IMMEDIATE`.
 *
 * `UNIQUE(starts_at)` остаётся декларативным барьером, но конфликт определяется
 * внутри транзакции, чтобы не отдавать наружу детали ошибки SQLite.
 */
export function createBooking(db: DatabaseSync, booking: BookingRecord): CreateBookingResult {
  return runImmediateTransaction(db, () => {
    const overlapping = findOverlappingBooking(db, booking.startsAt)

    if (overlapping !== undefined) {
      if (
        overlapping.startsAt === booking.startsAt &&
        overlapping.guestEmail === booking.guestEmail
      ) {
        return { outcome: 'existing', booking: overlapping }
      }

      return { outcome: 'conflict' }
    }

    insertBooking(db, booking)
    return { outcome: 'created', booking }
  })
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
