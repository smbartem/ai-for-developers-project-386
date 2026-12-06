import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import type { components } from '../../../types/api.js'
import { buildApp } from '../app.js'

type Booking = components['schemas']['Booking']

const NOW = Date.parse('2026-03-27T20:59:59Z')
const D1_10_00 = '2026-03-28T07:00:00Z'

const tempDirs: string[] = []
const apps: FastifyInstance[] = []

interface TestApp {
  readonly app: FastifyInstance
  readonly dbPath: string
}

async function createTestApp(): Promise<TestApp> {
  const dir = mkdtempSync(join(tmpdir(), 'booking-concurrency-'))
  tempDirs.push(dir)

  const dbPath = join(dir, 'booking.sqlite')
  const app = await buildApp({ logger: false, now: () => NOW, dbPath })
  apps.push(app)

  return { app, dbPath }
}

function countBookings(app: FastifyInstance): number {
  const row = app.db.prepare('SELECT COUNT(*) AS count FROM bookings').get()
  return Number(row?.count ?? 0)
}

function createBooking(app: FastifyInstance, guestEmail: string) {
  return app.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: { startsAt: D1_10_00, guestName: 'Анна', guestEmail },
  })
}

afterEach(async () => {
  for (const app of apps.splice(0)) {
    await app.close()
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('POST /api/bookings: гонка и занятость базы', () => {
  it('BOOK-10: 10 параллельных POST на один Слот дают 201, девять 409 и одну строку', async () => {
    const { app } = await createTestApp()

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, index) => createBooking(app, `guest${index}@example.com`)),
    )

    const created = responses.filter((response) => response.statusCode === 201)
    const conflicts = responses.filter((response) => response.statusCode === 409)

    expect(created).toHaveLength(1)
    expect(conflicts).toHaveLength(9)

    for (const conflict of conflicts) {
      expect(conflict.json()).toEqual({
        error: {
          code: 'SLOT_TAKEN',
          message: 'Это время уже занято. Выберите другой слот.',
        },
      })
    }

    expect(countBookings(app)).toBe(1)

    const booking = created[0]?.json<Booking>()
    const stored = app.db.prepare('SELECT guest_email FROM bookings').get()
    expect(stored?.guest_email).toBe(booking?.guestEmail)
  })

  it('BOOK-11: SQLITE_BUSY в API превращается в 503 без внутренних деталей', async () => {
    const { app, dbPath } = await createTestApp()
    app.db.exec('PRAGMA busy_timeout = 0')

    const holder = new DatabaseSync(dbPath, { timeout: 0 })

    try {
      holder.exec('BEGIN IMMEDIATE')

      const response = await createBooking(app, 'anna@example.com')

      expect(response.statusCode).toBe(503)
      expect(response.json()).toEqual({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Сервис временно недоступен, попробуйте ещё раз.',
        },
      })

      for (const leaked of ['database is locked', 'SQLITE', 'errcode', 'stack']) {
        expect(response.body).not.toContain(leaked)
      }

      expect(countBookings(app)).toBe(0)
      expect(app.db.isTransaction).toBe(false)
    } finally {
      if (holder.isTransaction) {
        holder.exec('ROLLBACK')
      }
      holder.close()
    }

    const retry = await createBooking(app, 'anna@example.com')

    expect(retry.statusCode).toBe(201)
    expect(countBookings(app)).toBe(1)
  })
})
