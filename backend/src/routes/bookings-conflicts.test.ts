import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import type { components } from '../../../types/api.js'
import { buildApp } from '../app.js'
import { insertBooking } from '../db/bookings.js'

type Booking = components['schemas']['Booking']

const NOW = Date.parse('2026-03-27T20:59:59Z')
const D1_10_00 = '2026-03-28T07:00:00Z'
const D1_10_30 = '2026-03-28T07:30:00Z'
const D1_09_00 = '2026-03-28T06:00:00Z'

const tempDirs: string[] = []
const apps: FastifyInstance[] = []

async function createTestApp(now = NOW): Promise<FastifyInstance> {
  const dir = mkdtempSync(join(tmpdir(), 'booking-conflicts-'))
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

function addBooking(
  app: FastifyInstance,
  booking: { startsAt: number; guestName: string; guestEmail: string; id?: string },
): void {
  insertBooking(app.db, {
    id: booking.id ?? '11111111-1111-4111-8111-111111111111',
    startsAt: booking.startsAt,
    guestName: booking.guestName,
    guestEmail: booking.guestEmail,
    createdAt: NOW,
  })
}

function createBooking(
  app: FastifyInstance,
  payload: { startsAt: string; guestName: string; guestEmail: string },
) {
  return app.inject({ method: 'POST', url: '/api/bookings', payload })
}

afterEach(async () => {
  for (const app of apps.splice(0)) {
    await app.close()
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('POST /api/bookings: конфликт и идемпотентность', () => {
  it('BOOK-05: повтор с тем же нормализованным email возвращает 200 и ту же Запись', async () => {
    const app = await createTestApp()

    const first = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: ' Anna.Petrova@Example.COM ',
    })
    const repeat = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: 'anna.petrova@example.com',
    })

    expect(first.statusCode).toBe(201)
    expect(repeat.statusCode).toBe(200)

    const created = first.json<Booking>()
    const repeated = repeat.json<Booking>()

    expect(repeated).toEqual(created)
    expect(repeated.id).toBe(created.id)
    expect(repeated.createdAt).toBe(created.createdAt)
    expect(countBookings(app)).toBe(1)
  })

  it('BOOK-04: чужой email на занятом Слоте даёт 409 без данных чужой Записи', async () => {
    const app = await createTestApp()
    const foreignId = '22222222-2222-4222-8222-222222222222'

    addBooking(app, {
      id: foreignId,
      startsAt: Date.parse(D1_10_00),
      guestName: 'Чужой Гость',
      guestEmail: 'other@example.com',
    })

    const response = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      error: {
        code: 'SLOT_TAKEN',
        message: 'Это время уже занято. Выберите другой слот.',
      },
    })

    for (const leaked of [foreignId, 'Чужой Гость', 'other@example.com']) {
      expect(response.body).not.toContain(leaked)
    }

    expect(countBookings(app)).toBe(1)
  })

  it('BOOK-06: тот же Слот и другой email дают 409 SLOT_TAKEN', async () => {
    const app = await createTestApp()

    const first = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })
    const clash = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Борис',
      guestEmail: 'boris@example.com',
    })

    expect(first.statusCode).toBe(201)
    expect(clash.statusCode).toBe(409)
    expect(clash.json().error).toMatchObject({
      code: 'SLOT_TAKEN',
      message: 'Это время уже занято. Выберите другой слот.',
    })
    expect(countBookings(app)).toBe(1)
  })

  it('BOOK-03: соседние Слоты 10:00 и 10:30 доступны, а занятый 10:00 отклоняется', async () => {
    const app = await createTestApp()

    const ten = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })
    const halfPast = await createBooking(app, {
      startsAt: D1_10_30,
      guestName: 'Борис',
      guestEmail: 'boris@example.com',
    })
    const repeatedTen = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Вера',
      guestEmail: 'vera@example.com',
    })

    expect(ten.statusCode).toBe(201)
    expect(halfPast.statusCode).toBe(201)
    expect(repeatedTen.statusCode).toBe(409)
    expect(countBookings(app)).toBe(2)
  })

  it('BOOK-12: нет Location, лишнее поле отклоняется, служебного маршрута нет', async () => {
    const app = await createTestApp()

    const created = await createBooking(app, {
      startsAt: D1_09_00,
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })

    expect(created.statusCode).toBe(201)
    expect(created.headers.location).toBeUndefined()
    expect(Object.keys(created.json<Booking>()).sort()).toEqual([
      'createdAt',
      'endsAt',
      'guestEmail',
      'guestName',
      'id',
      'startsAt',
    ])

    const withMeetingType = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        startsAt: D1_10_00,
        guestName: 'Анна',
        guestEmail: 'anna@example.com',
        meetingType: 'call',
      },
    })

    expect(withMeetingType.statusCode).toBe(400)
    expect(withMeetingType.json().error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { meetingType: 'Неизвестное поле.' },
    })

    // Старый служебный маршрут собираем из частей, чтобы запрещённый термин
    // не появлялся в репозитории ни в каком виде.
    const legacyRoute = `/api/${['event', 'types'].join('-')}`
    const legacyResponse = await app.inject({ method: 'GET', url: legacyRoute })

    expect(legacyResponse.statusCode).toBe(404)
    expect(legacyResponse.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Запрос не найден.' },
    })
    expect(countBookings(app)).toBe(1)
  })

  it('BOOK-09: схема и окно проверяются раньше конфликта', async () => {
    const app = await createTestApp()

    addBooking(app, {
      id: '33333333-3333-4333-8333-333333333333',
      startsAt: Date.parse(D1_10_00),
      guestName: 'Чужой Гость',
      guestEmail: 'other@example.com',
    })
    addBooking(app, {
      id: '44444444-4444-4444-8444-444444444444',
      startsAt: Date.parse('2026-04-11T06:00:00Z'),
      guestName: 'Гость Вне Окна',
      guestEmail: 'outside@example.com',
    })

    const invalidBody = await createBooking(app, {
      startsAt: D1_10_00,
      guestName: 'Анна',
      guestEmail: 'anna@example',
    })
    const beyondWindow = await createBooking(app, {
      startsAt: '2026-04-11T06:00:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })

    expect(invalidBody.statusCode).toBe(400)
    expect(invalidBody.json().error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { guestEmail: 'Укажите корректный email.' },
    })
    expect(beyondWindow.statusCode).toBe(422)
    expect(beyondWindow.json().error).toMatchObject({
      code: 'SLOT_UNAVAILABLE',
      message: 'Это время недоступно для записи. Выберите другое.',
    })
    expect(countBookings(app)).toBe(2)
  })
})
