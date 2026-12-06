import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import type { components } from '../../../types/api.js'
import { buildApp } from '../app.js'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']

const NOW = Date.parse('2026-03-27T20:59:59Z')

const tempDirs: string[] = []
const apps: FastifyInstance[] = []

interface TestContext {
  app: FastifyInstance
  setNow: (nowMs: number) => void
}

async function createTestApp(initialNow = NOW): Promise<TestContext> {
  const dir = mkdtempSync(join(tmpdir(), 'booking-list-'))
  tempDirs.push(dir)

  let nowMs = initialNow
  const app = await buildApp({
    logger: false,
    now: () => nowMs,
    dbPath: join(dir, 'booking.sqlite'),
  })
  apps.push(app)

  return {
    app,
    setNow(nextNow) {
      nowMs = nextNow
    },
  }
}

interface SeedBookingInput {
  id?: string
  startsAt: number
  guestName?: string
  guestEmail?: string
}

function seedBooking(
  app: FastifyInstance,
  {
    id = randomUUID(),
    startsAt,
    guestName = 'Гость',
    guestEmail = 'guest@example.com',
  }: SeedBookingInput,
): void {
  app.db
    .prepare(
      `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(id, startsAt, guestName, guestEmail, NOW)
}

async function listBookings(app: FastifyInstance, query = ''): Promise<BookingsResponse> {
  const response = await app.inject({
    method: 'GET',
    url: `/api/bookings${query}`,
  })

  expect(response.statusCode).toBe(200)
  return response.json<BookingsResponse>()
}

afterEach(async () => {
  for (const app of apps.splice(0)) {
    await app.close()
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('GET /api/bookings', () => {
  it('LIST-02: отдаёт конверт с total, limit, offset и страницу записей', async () => {
    const { app } = await createTestApp()
    seedBooking(app, { id: 'first', startsAt: Date.parse('2026-03-28T06:00:00Z') })
    seedBooking(app, { id: 'second', startsAt: Date.parse('2026-03-28T06:30:00Z') })
    seedBooking(app, { id: 'third', startsAt: Date.parse('2026-03-28T07:00:00Z') })

    const all = await listBookings(app)

    expect(all).toMatchObject({ total: 3, limit: 50, offset: 0, timezone: 'Europe/Moscow' })
    expect(all.items).toHaveLength(3)

    const page = await listBookings(app, '?limit=1&offset=1')

    expect(page).toMatchObject({ total: 3, limit: 1, offset: 1 })
    expect(page.items.map((booking: Booking) => booking.id)).toEqual(['second'])

    const largestPage = await listBookings(app, '?limit=200')

    expect(largestPage.limit).toBe(200)
  })

  it('LIST-01: отдаёт только предстоящие Записи по возрастанию времени', async () => {
    const { app } = await createTestApp()
    seedBooking(app, { id: 'past', startsAt: NOW - 30 * 60 * 1000 })
    seedBooking(app, { id: 'a-later', startsAt: Date.parse('2026-03-28T07:00:00Z') })
    seedBooking(app, { id: 'z-earlier', startsAt: Date.parse('2026-03-28T06:00:00Z') })

    const body = await listBookings(app)

    expect(body.total).toBe(2)
    expect(body.items.map((booking: Booking) => booking.id)).toEqual(['z-earlier', 'a-later'])
    expect(body.items.map((booking: Booking) => booking.startsAt)).toEqual([
      '2026-03-28T06:00:00.000Z',
      '2026-03-28T07:00:00.000Z',
    ])
  })

  it('LIST-04: после сдвига часов начавшаяся Запись исчезает и total уменьшается', async () => {
    const { app, setNow } = await createTestApp()
    const startingAt = Date.parse('2026-03-28T06:00:00Z')
    seedBooking(app, { id: 'starting', startsAt: startingAt })
    seedBooking(app, { id: 'later', startsAt: Date.parse('2026-03-28T06:30:00Z') })

    const before = await listBookings(app)

    expect(before.total).toBe(2)

    setNow(startingAt)

    const after = await listBookings(app)

    expect(after.total).toBe(1)
    expect(after.items.map((booking: Booking) => booking.id)).toEqual(['later'])
  })

  it('LIST-05: отдаёт timezone и Cache-Control no-store', async () => {
    const { app } = await createTestApp()

    const response = await app.inject({ method: 'GET', url: '/api/bookings' })

    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json<BookingsResponse>().timezone).toBe('Europe/Moscow')

    const invalid = await app.inject({ method: 'GET', url: '/api/bookings?limit=0' })

    expect(invalid.statusCode).toBe(400)
    expect(invalid.headers['cache-control']).toBe('no-store')
  })

  it('BOOK-13: после создания Запись занята в слотах и видна в списке', async () => {
    const { app } = await createTestApp()
    const startsAt = '2026-03-28T06:00:00Z'

    const created = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: { startsAt, guestName: 'Анна', guestEmail: 'anna@example.com' },
    })

    expect(created.statusCode).toBe(201)
    const booking = created.json<Booking>()

    const slots = await app.inject({ method: 'GET', url: '/api/slots' })

    expect(slots.statusCode).toBe(200)
    const day = slots
      .json<components['schemas']['SlotsResponse']>()
      .days.find((item) => item.date === '2026-03-28')
    expect(day?.slots.find((slot) => slot.startsAt === '2026-03-28T06:00:00.000Z')).toMatchObject({
      status: 'taken',
    })

    const list = await listBookings(app)

    expect(list.total).toBe(1)
    expect(list.items.map((item: Booking) => item.id)).toEqual([booking.id])
    expect(list.items[0]).toMatchObject({
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
      startsAt: '2026-03-28T06:00:00.000Z',
    })
  })

  it('LIST-03: пустой список отдаётся с 200, невалидные limit и offset дают 400', async () => {
    const { app } = await createTestApp()

    const emptyResponse = await app.inject({ method: 'GET', url: '/api/bookings' })

    expect(emptyResponse.statusCode).toBe(200)
    expect(emptyResponse.json<BookingsResponse>()).toEqual({
      items: [],
      total: 0,
      limit: 50,
      offset: 0,
      timezone: 'Europe/Moscow',
    })

    const invalidQueries = [
      { query: '?limit=0', field: 'limit' },
      { query: '?limit=201', field: 'limit' },
      { query: '?limit=-1', field: 'limit' },
      { query: '?limit=abc', field: 'limit' },
      { query: '?limit=1.5', field: 'limit' },
      { query: '?offset=-1', field: 'offset' },
      { query: '?offset=abc', field: 'offset' },
      { query: '?offset=1.5', field: 'offset' },
    ]

    for (const { query, field } of invalidQueries) {
      const response = await app.inject({ method: 'GET', url: `/api/bookings${query}` })

      expect(response.statusCode, query).toBe(400)
      expect(response.json(), query).toMatchObject({
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы.',
          details: { [field]: expect.any(String) },
        },
      })
    }
  })
})
