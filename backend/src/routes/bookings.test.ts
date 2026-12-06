import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import type { components } from '../../../types/api.js'
import { buildApp } from '../app.js'

type Booking = components['schemas']['Booking']

const NOW = Date.parse('2026-03-27T20:59:59Z')
const D1_SLOT = '2026-03-28T06:00:00Z'

const tempDirs: string[] = []
const apps: FastifyInstance[] = []

async function createTestApp(now = NOW): Promise<FastifyInstance> {
  const dir = mkdtempSync(join(tmpdir(), 'booking-create-'))
  tempDirs.push(dir)

  const app = await buildApp({
    logger: false,
    now: () => now,
    dbPath: join(dir, 'booking.sqlite'),
  })
  apps.push(app)

  return app
}

function countBookings(app: FastifyInstance): number {
  const row = app.db.prepare('SELECT COUNT(*) AS count FROM bookings').get()
  return Number(row?.count ?? 0)
}

afterEach(async () => {
  for (const app of apps.splice(0)) {
    await app.close()
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('POST /api/bookings', () => {
  it('BOOK-01: валидный запрос создаёт Запись и отдаёт 201', async () => {
    const app = await createTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: D1_SLOT,
        guestName: 'Анна',
        guestEmail: 'anna@example.com',
      },
    })

    expect(response.statusCode).toBe(201)

    const booking = response.json<Booking>()
    expect(booking).toEqual({
      id: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      ),
      startsAt: '2026-03-28T06:00:00.000Z',
      endsAt: '2026-03-28T06:30:00.000Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
      createdAt: '2026-03-27T20:59:59.000Z',
    })
    expect(countBookings(app)).toBe(1)
  })

  it('BOOK-02: тримит имя, приводит email к нижнему регистру и разрешает повторный email', async () => {
    const app = await createTestApp()

    const first = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: D1_SLOT,
        guestName: '  Анна  ',
        guestEmail: ' Anna.Petrova@Example.COM ',
      },
    })
    const second = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: '2026-03-28T06:30:00Z',
        guestName: 'Анна',
        guestEmail: 'anna.petrova@example.com',
      },
    })

    expect(first.statusCode).toBe(201)
    expect(first.json<Booking>()).toMatchObject({
      guestName: 'Анна',
      guestEmail: 'anna.petrova@example.com',
    })
    expect(second.statusCode).toBe(201)
    expect(countBookings(app)).toBe(2)

    const stored = app.db
      .prepare('SELECT guest_name, guest_email FROM bookings ORDER BY starts_at')
      .all()
    expect(stored).toEqual([
      { guest_name: 'Анна', guest_email: 'anna.petrova@example.com' },
      { guest_name: 'Анна', guest_email: 'anna.petrova@example.com' },
    ])
  })

  it('BOOK-07: невалидные поля дают 400 с русской картой details и не создают Запись', async () => {
    const app = await createTestApp()

    const cases = [
      {
        title: 'пустое имя',
        payload: { startsAt: D1_SLOT, guestName: '   ', guestEmail: 'anna@example.com' },
        details: { guestName: 'Укажите имя.' },
      },
      {
        title: 'имя длиннее 100 символов',
        payload: {
          startsAt: D1_SLOT,
          guestName: 'А'.repeat(101),
          guestEmail: 'anna@example.com',
        },
        details: { guestName: 'Имя должно быть не длиннее 100 символов.' },
      },
      {
        title: 'email короче 3 символов',
        payload: { startsAt: D1_SLOT, guestName: 'Анна', guestEmail: 'a@' },
        details: { guestEmail: 'Укажите корректный email.' },
      },
      {
        title: 'email длиннее 254 символов',
        payload: {
          startsAt: D1_SLOT,
          guestName: 'Анна',
          guestEmail: `${'a'.repeat(250)}@b.co`,
        },
        details: { guestEmail: 'Email слишком длинный.' },
      },
      {
        title: 'email неверного формата',
        payload: { startsAt: D1_SLOT, guestName: 'Анна', guestEmail: 'anna@example' },
        details: { guestEmail: 'Укажите корректный email.' },
      },
      {
        title: 'лишнее поле duration',
        payload: {
          startsAt: D1_SLOT,
          guestName: 'Анна',
          guestEmail: 'anna@example.com',
          duration: 30,
        },
        details: { duration: 'Неизвестное поле.' },
      },
      {
        title: 'отсутствующие поля',
        payload: {},
        details: {
          startsAt: 'Укажите время.',
          guestName: 'Укажите имя.',
          guestEmail: 'Укажите email.',
        },
      },
      {
        title: 'поля неверного типа',
        payload: { startsAt: 123, guestName: ['Анна'], guestEmail: { value: 'anna@example.com' } },
        details: {
          startsAt: 'Укажите время.',
          guestName: 'Укажите имя.',
          guestEmail: 'Укажите email.',
        },
      },
      {
        title: 'некорректный startsAt',
        payload: { startsAt: 'завтра утром', guestName: 'Анна', guestEmail: 'anna@example.com' },
        details: { startsAt: 'Укажите корректное время.' },
      },
    ]

    for (const testCase of cases) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: testCase.payload,
      })

      expect(response.statusCode, testCase.title).toBe(400)
      expect(response.json(), testCase.title).toEqual({
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы.',
          details: testCase.details,
        },
      })
    }

    expect(countBookings(app)).toBe(0)
  })

  it('BOOK-07: битый JSON даёт 400 VALIDATION_FAILED с details', async () => {
    const app = await createTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      headers: { 'content-type': 'application/json' },
      payload: '{bad json',
    })

    expect(response.statusCode).toBe(400)

    const body = response.json()
    expect(body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
      message: 'Проверьте поля формы.',
    })
    expect(body.error.details).toEqual(expect.any(Object))
    expect(Object.keys(body.error.details).length).toBeGreaterThan(0)
    expect(countBookings(app)).toBe(0)
  })

  it('BOOK-08: недоступное время даёт 422 без причины в ответе', async () => {
    const app = await createTestApp()

    const unavailableStartsAt = [
      { title: 'прошлое', startsAt: '2026-03-27T06:00:00Z' },
      { title: 'вне окна', startsAt: '2026-04-11T06:00:00Z' },
      { title: 'не на сетке', startsAt: '2026-03-28T06:15:00Z' },
      { title: 'до рабочих часов', startsAt: '2026-03-28T03:00:00Z' },
      { title: 'после рабочих часов', startsAt: '2026-03-28T15:00:00Z' },
    ]

    for (const testCase of unavailableStartsAt) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: {
          startsAt: testCase.startsAt,
          guestName: 'Анна',
          guestEmail: 'anna@example.com',
        },
      })

      expect(response.statusCode, testCase.title).toBe(422)
      expect(response.json(), testCase.title).toEqual({
        error: {
          code: 'SLOT_UNAVAILABLE',
          message: 'Это время недоступно для записи. Выберите другое.',
        },
      })

      const body = response.body
      for (const reason of ['past', 'beyond_window', 'off_grid', 'outside_hours']) {
        expect(body, testCase.title).not.toContain(reason)
      }
    }

    expect(countBookings(app)).toBe(0)
  })

  it('BOOK-09: сначала проверяется схема, поэтому невалидное тело даёт 400, а не 422', async () => {
    const app = await createTestApp()

    const invalidBodyForPastSlot = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: '2026-03-27T06:00:00Z',
        guestName: 'Анна',
        guestEmail: 'anna@example',
      },
    })
    const extraFieldForPastSlot = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: '2026-03-27T06:00:00Z',
        guestName: 'Анна',
        guestEmail: 'anna@example.com',
        duration: 30,
      },
    })

    expect(invalidBodyForPastSlot.statusCode).toBe(400)
    expect(invalidBodyForPastSlot.json().error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { guestEmail: 'Укажите корректный email.' },
    })
    expect(extraFieldForPastSlot.statusCode).toBe(400)
    expect(extraFieldForPastSlot.json().error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { duration: 'Неизвестное поле.' },
    })
    expect(countBookings(app)).toBe(0)
  })
})
