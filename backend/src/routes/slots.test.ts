import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'

import { buildApp } from '../app.js'
import type { components } from '../../../types/api.js'

type SlotsResponse = components['schemas']['SlotsResponse']
type Slot = components['schemas']['Slot']

const BASE_NOW = Date.parse('2026-03-28T09:00:00Z')

const tempDirs: string[] = []

function createTempDatabasePath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'booking-slots-'))
  tempDirs.push(dir)
  return join(dir, 'booking.sqlite')
}

function slotAt(response: SlotsResponse, dayIndex: number, slotIndex: number): Slot {
  const slot = response.days[dayIndex]?.slots[slotIndex]
  if (!slot) {
    throw new Error(`Нет Слота ${dayIndex}:${slotIndex} в ответе`)
  }
  return slot
}

function seedBooking(startsAt: number, guestEmail = 'guest@example.com'): void {
  app.db
    .prepare(
      `INSERT INTO bookings (id, starts_at, guest_name, guest_email, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(randomUUID(), startsAt, 'Гость', guestEmail, BASE_NOW)
}

let app: FastifyInstance
let nowMs: number

beforeEach(async () => {
  nowMs = BASE_NOW
  app = await buildApp({
    logger: false,
    now: () => nowMs,
    dbPath: createTempDatabasePath(),
  })
})

afterEach(async () => {
  await app.close()

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function getSlots(url = '/api/slots'): Promise<SlotsResponse> {
  const response = await app.inject({ method: 'GET', url })
  expect(response.statusCode).toBe(200)
  return response.json() as SlotsResponse
}

describe('GET /api/slots', () => {
  it('SLOT-01: отдаёт ровно 14 дней D1…D14 начиная с завтрашнего дня в Москве', async () => {
    const { days } = await getSlots()

    expect(days).toHaveLength(14)
    expect(days.map((day) => day.date)).toEqual([
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
      '2026-04-01',
      '2026-04-02',
      '2026-04-03',
      '2026-04-04',
      '2026-04-05',
      '2026-04-06',
      '2026-04-07',
      '2026-04-08',
      '2026-04-09',
      '2026-04-10',
      '2026-04-11',
    ])
  })

  it('SLOT-01: переход через полночь по Москве сдвигает окно на день', async () => {
    nowMs = Date.parse('2026-03-27T20:59:59Z')

    expect((await getSlots()).days[0]?.date).toBe('2026-03-28')

    nowMs = Date.parse('2026-03-27T21:00:00Z')

    expect((await getSlots()).days[0]?.date).toBe('2026-03-29')
  })

  it('SLOT-03: в каждом дне 18 Слотов 09:00…17:30 по возрастанию, endsAt = startsAt + 30 минут', async () => {
    const { days } = await getSlots()

    for (const day of days) {
      expect(day.slots).toHaveLength(18)

      const firstStart = Date.parse(`${day.date}T06:00:00Z`)
      expect(day.slots[0]?.startsAt).toBe(`${day.date}T06:00:00.000Z`)
      expect(day.slots.at(-1)?.startsAt).toBe(`${day.date}T14:30:00.000Z`)
      expect(day.slots.map((slot) => Date.parse(slot.startsAt))).toStrictEqual(
        Array.from({ length: 18 }, (_, index) => firstStart + index * 30 * 60 * 1000),
      )

      for (const slot of day.slots) {
        expect(Date.parse(slot.endsAt)).toBe(Date.parse(slot.startsAt) + 30 * 60 * 1000)
      }
    }
  })

  it('SLOT-05: лишние query-параметры игнорируются, окно всегда полное', async () => {
    const baseline = await getSlots()

    for (const url of [
      '/api/slots?date=2026-03-29',
      '/api/slots?foo=1',
      '/api/slots?date=1999-01-01&foo=bar',
    ]) {
      const response = await app.inject({ method: 'GET', url })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual(baseline)
    }
  })

  it('SLOT-06: занятые Слоты остаются в ответе со статусом taken, свободные — available', async () => {
    const before = await getSlots()
    const first = slotAt(before, 0, 0)
    const middle = slotAt(before, 2, 9)

    seedBooking(Date.parse(first.startsAt))
    seedBooking(Date.parse(middle.startsAt), 'other@example.com')

    const after = await getSlots()

    expect(after.days.map((day) => day.slots.map((slot) => [slot.startsAt, slot.endsAt]))).toEqual(
      before.days.map((day) => day.slots.map((slot) => [slot.startsAt, slot.endsAt])),
    )

    expect(slotAt(after, 0, 0)).toEqual({ ...first, status: 'taken' })
    expect(slotAt(after, 2, 9)).toEqual({ ...middle, status: 'taken' })

    const allSlots = after.days.flatMap((day) => day.slots)
    expect(allSlots.filter((slot) => slot.status === 'taken')).toHaveLength(2)
    expect(allSlots.filter((slot) => slot.status === 'available')).toHaveLength(250)
  })

  it('SLOT-07: timezone равен Europe/Moscow, даты дней — YYYY-MM-DD', async () => {
    const response = await getSlots()

    expect(response.timezone).toBe('Europe/Moscow')

    for (const day of response.days) {
      expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(day.slots[0]?.startsAt).toBe(`${day.date}T06:00:00.000Z`)
    }
  })

  it('SLOT-08: ответы GET /api/slots идут с Cache-Control: no-store', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/slots' })

    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('SLOT-09: в ответе 252 Слота без пагинации, тело меньше 100 КБ', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/slots' })
    const body = response.json() as SlotsResponse

    expect(body.days).toHaveLength(14)
    expect(body.days.every((day) => day.slots.length === 18)).toBe(true)
    expect(body.days.reduce((sum, day) => sum + day.slots.length, 0)).toBe(252)
    expect(Buffer.byteLength(response.body, 'utf8')).toBeLessThan(100 * 1024)

    expect(body).not.toHaveProperty('total')
    expect(body).not.toHaveProperty('limit')
    expect(body).not.toHaveProperty('offset')
  })

  it('SLOT-10: 09:00 по Москве — это 06:00Z, границы дня не съезжают', async () => {
    const response = await getSlots()
    const firstDay = response.days[0]

    expect(firstDay?.date).toBe('2026-03-29')
    expect(slotAt(response, 0, 0)).toEqual({
      startsAt: '2026-03-29T06:00:00.000Z',
      endsAt: '2026-03-29T06:30:00.000Z',
      status: 'available',
    })
    expect(firstDay?.slots.at(-1)).toEqual({
      startsAt: '2026-03-29T14:30:00.000Z',
      endsAt: '2026-03-29T15:00:00.000Z',
      status: 'available',
    })

    nowMs = Date.parse('2026-03-27T20:59:59Z')

    const beforeMidnight = await getSlots()
    expect(beforeMidnight.days[0]?.date).toBe('2026-03-28')
    expect(slotAt(beforeMidnight, 0, 0).startsAt).toBe('2026-03-28T06:00:00.000Z')

    nowMs = Date.parse('2026-03-27T21:00:00Z')

    const nextWindow = await getSlots()
    expect(nextWindow.days[0]?.date).toBe('2026-03-29')
    expect(nextWindow.days[0]?.slots[0]?.startsAt).toBe('2026-03-29T06:00:00.000Z')
  })
})
