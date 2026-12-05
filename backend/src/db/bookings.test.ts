import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'

import { type BookingRecord, createBooking, insertBooking } from './bookings.js'
import { openDatabase } from './database.js'
import { migrate } from './migrations.js'

const NOW = Date.parse('2026-03-27T20:59:59Z')
const MINUTE_MS = 60 * 1000
const TEN_00 = Date.parse('2026-03-28T07:00:00Z')

const tempDirs: string[] = []
const databases: DatabaseSync[] = []

function createDatabase(): DatabaseSync {
  const dir = mkdtempSync(join(tmpdir(), 'booking-repository-'))
  tempDirs.push(dir)

  const db = openDatabase(join(dir, 'booking.sqlite'))
  migrate(db)
  databases.push(db)

  return db
}

function makeBooking(startsAt: number, guestEmail: string): BookingRecord {
  return {
    id: crypto.randomUUID(),
    startsAt,
    guestName: 'Гость',
    guestEmail,
    createdAt: NOW,
  }
}

function countBookings(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM bookings').get()

  return Number(row?.count ?? 0)
}

afterEach(() => {
  for (const db of databases.splice(0)) {
    if (db.isOpen) {
      db.close()
    }
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Занятость в SQLite', () => {
  it('BOOK-03: соседние получасовые Записи не пересекаются', () => {
    const db = createDatabase()
    insertBooking(db, makeBooking(TEN_00, 'anna@example.com'))

    const result = createBooking(db, makeBooking(TEN_00 + 30 * MINUTE_MS, 'boris@example.com'))

    expect(result.outcome).toBe('created')
    expect(countBookings(db)).toBe(2)
  })

  it('BOOK-09: пересечение полуоткрытых интервалов отклоняется как конфликт', () => {
    const db = createDatabase()
    insertBooking(db, makeBooking(TEN_00, 'anna@example.com'))

    const result = createBooking(db, makeBooking(TEN_00 + 15 * MINUTE_MS, 'boris@example.com'))

    expect(result).toEqual({ outcome: 'conflict' })
    expect(countBookings(db)).toBe(1)
  })

  it('BOOK-05: повтор того же старта с тем же email возвращает ту же Запись', () => {
    const db = createDatabase()
    const first = makeBooking(TEN_00, 'anna@example.com')
    insertBooking(db, first)

    const result = createBooking(db, makeBooking(TEN_00, 'anna@example.com'))

    expect(result).toEqual({ outcome: 'existing', booking: first })
    expect(countBookings(db)).toBe(1)
  })
})
