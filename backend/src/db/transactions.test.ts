import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { migrate } from './migrations.js'
import { isSqliteBusyError, runImmediateTransaction } from './transactions.js'

const tempDirs: string[] = []
const connections: DatabaseSync[] = []

function createDatabasePath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'booking-transactions-'))
  tempDirs.push(dir)
  return join(dir, 'booking.sqlite')
}

function openMigratedDatabase(databasePath: string): DatabaseSync {
  const db = openDatabase(databasePath)
  migrate(db)
  connections.push(db)
  return db
}

function countBookings(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM bookings').get()
  return Number(row?.count ?? 0)
}

function insertTestBooking(db: DatabaseSync, id: string, startsAt: number): void {
  db.prepare(
    `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, startsAt, 'Анна', 'anna@example.com', startsAt)
}

afterEach(() => {
  for (const db of connections.splice(0)) {
    if (db.isOpen) {
      db.close()
    }
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Транзакции SQLite', () => {
  it('BOOK-11: фиксирует изменения и возвращает результат при успехе', () => {
    const db = openMigratedDatabase(createDatabasePath())

    const result = runImmediateTransaction(db, () => {
      insertTestBooking(db, '11111111-1111-4111-8111-111111111111', 1_000)
      return 'готово' as const
    })

    expect(result).toBe('готово')
    expect(countBookings(db)).toBe(1)
    expect(db.isTransaction).toBe(false)
  })

  it('BOOK-11: откатывает изменения при ошибке и не оставляет открытую транзакцию', () => {
    const db = openMigratedDatabase(createDatabasePath())

    expect(() =>
      runImmediateTransaction(db, () => {
        insertTestBooking(db, '22222222-2222-4222-8222-222222222222', 2_000)
        // Дубликат старта нарушает UNIQUE(starts_at) уже внутри транзакции.
        insertTestBooking(db, '33333333-3333-4333-8333-333333333333', 2_000)
      }),
    ).toThrow()

    expect(countBookings(db)).toBe(0)
    expect(db.isTransaction).toBe(false)
  })
})

describe('BOOK-11: занятость SQLite на двух соединениях', () => {
  it('детерминированно получает SQLITE_BUSY (5) при BEGIN IMMEDIATE с timeout 0', () => {
    const databasePath = createDatabasePath()
    const holder = openMigratedDatabase(databasePath)
    const waiter = openMigratedDatabase(databasePath)
    holder.exec('PRAGMA busy_timeout = 0')
    waiter.exec('PRAGMA busy_timeout = 0')

    holder.exec('BEGIN IMMEDIATE')

    let caught: unknown
    try {
      runImmediateTransaction(waiter, () => undefined)
    } catch (error) {
      caught = error
    }

    expect(caught).toMatchObject({ errcode: 5 })
    expect(isSqliteBusyError(caught)).toBe(true)
    expect(waiter.isTransaction).toBe(false)
    expect(isSqliteBusyError(new Error('boom'))).toBe(false)
    expect(isSqliteBusyError({ errcode: 1811 })).toBe(false)
    expect(isSqliteBusyError({ code: 'SQLITE_BUSY' })).toBe(true)

    holder.exec('ROLLBACK')

    const count = runImmediateTransaction(waiter, () => countBookings(waiter))
    expect(count).toBe(0)
  })

  it('детерминированно получает SQLITE_BUSY_SNAPSHOT (517) на устаревшем снимке', () => {
    const databasePath = createDatabasePath()
    const reader = openMigratedDatabase(databasePath)
    const writer = openMigratedDatabase(databasePath)

    reader.exec('BEGIN')
    reader.prepare('SELECT COUNT(*) FROM bookings').get()

    writer.exec('BEGIN IMMEDIATE')
    insertTestBooking(writer, '44444444-4444-4444-8444-444444444444', 5_000)
    writer.exec('COMMIT')

    let caught: unknown
    try {
      insertTestBooking(reader, '55555555-5555-4555-8555-555555555555', 5_500)
    } catch (error) {
      caught = error
    }

    expect(caught).toMatchObject({ errcode: 517 })
    expect(isSqliteBusyError(caught)).toBe(true)

    reader.exec('ROLLBACK')
    expect(countBookings(reader)).toBe(1)
  })
})
