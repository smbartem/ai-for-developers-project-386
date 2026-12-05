import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { migrate, migrations, type Migration } from './migrations.js'

interface BookingRow {
  id: string
  startsAt: number
  guestName: string
  guestEmail: string
  createdAt: number
}

const validBooking: BookingRow = {
  id: '8f14e45f-ceea-4c1c-bb3f-3a2c0f1f9e01',
  startsAt: Date.parse('2026-12-07T06:00:00Z'),
  guestName: 'Гость',
  guestEmail: 'guest@example.com',
  createdAt: Date.parse('2026-12-06T09:00:00Z'),
}

let dir: string
let databasePath: string
let db: DatabaseSync

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'booking-migrations-'))
  databasePath = join(dir, 'booking.sqlite')
  db = openDatabase(databasePath)
})

afterEach(() => {
  if (db.isOpen) {
    db.close()
  }
  rmSync(dir, { recursive: true, force: true })
})

function insertBooking(overrides: Partial<BookingRow> = {}): void {
  const booking = { ...validBooking, ...overrides }

  db.prepare(
    `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(booking.id, booking.startsAt, booking.guestName, booking.guestEmail, booking.createdAt)
}

function schemaVersion(): number | undefined {
  return db.prepare('PRAGMA user_version').get()?.user_version as number | undefined
}

function tableExists(name: string): boolean {
  return (
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !==
    undefined
  )
}

describe('Миграции схемы', () => {
  it('создаёт таблицу bookings и выставляет user_version = 1', () => {
    expect(migrate(db)).toBe(1)

    expect(schemaVersion()).toBe(1)
    expect(tableExists('bookings')).toBe(true)
  })

  it('повторный запуск миграций не ломает схему и не меняет данные', () => {
    migrate(db)
    insertBooking()

    expect(migrate(db)).toBe(1)

    expect(schemaVersion()).toBe(1)
    expect(db.prepare('SELECT COUNT(*) AS count FROM bookings').get()?.count).toBe(1)
  })

  it('повторное открытие файла не применяет миграции заново', () => {
    migrate(db)
    insertBooking()

    db.close()
    db = openDatabase(databasePath)

    expect(migrate(db)).toBe(1)
    expect(schemaVersion()).toBe(1)
    expect(db.prepare('SELECT COUNT(*) AS count FROM bookings').get()?.count).toBe(1)
  })

  it('откатывает неудачную миграцию вместе с версией схемы', () => {
    migrate(db)
    const failingMigrations: Migration[] = [
      ...migrations,
      {
        version: 2,
        up(connection) {
          connection.exec('CREATE TABLE doomed (id INTEGER) STRICT')
          throw new Error('миграция упала')
        },
      },
    ]

    expect(() => migrate(db, failingMigrations)).toThrow('миграция упала')

    expect(schemaVersion()).toBe(1)
    expect(tableExists('doomed')).toBe(false)
    expect(db.isTransaction).toBe(false)
  })
})

describe('Схема таблицы bookings', () => {
  beforeEach(() => {
    migrate(db)
  })

  it('запрещает повторный starts_at', () => {
    insertBooking()

    expect(() => insertBooking({ id: 'a3f0b1c2-0000-4000-8000-000000000000' })).toThrow()
  })

  it('разрешает соседние Слоты с разными starts_at', () => {
    insertBooking()
    insertBooking({
      id: 'a3f0b1c2-0000-4000-8000-000000000000',
      startsAt: validBooking.startsAt + 30 * 60 * 1000,
    })

    expect(db.prepare('SELECT COUNT(*) AS count FROM bookings').get()?.count).toBe(2)
  })

  it('запрещает пустое и слишком длинное имя', () => {
    expect(() => insertBooking({ guestName: '' })).toThrow()
    expect(() => insertBooking({ id: randomUUID(), guestName: 'И'.repeat(101) })).toThrow()
  })

  it('запрещает слишком короткий и слишком длинный email', () => {
    expect(() => insertBooking({ guestEmail: 'ab' })).toThrow()
    expect(() =>
      insertBooking({ id: randomUUID(), guestEmail: `${'a'.repeat(250)}@example.com` }),
    ).toThrow()
  })

  it('требует положительные starts_at и created_at', () => {
    expect(() => insertBooking({ startsAt: 0 })).toThrow()
    expect(() => insertBooking({ startsAt: -1 })).toThrow()
    expect(() => insertBooking({ createdAt: 0 })).toThrow()
  })
})
