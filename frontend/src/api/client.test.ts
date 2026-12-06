import { afterEach, describe, expect, it, vi } from 'vitest'
import type { components } from '../../../types/api.js'
import { createBooking, getBookings, getSlots } from './client'
import { ApiError, NetworkError } from './errors'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']
type CreateBookingRequest = components['schemas']['CreateBookingRequest']
type SlotsResponse = components['schemas']['SlotsResponse']

afterEach(() => {
  vi.restoreAllMocks()
})

const slotsResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: [
    {
      date: '2026-12-07',
      slots: [
        {
          startsAt: '2026-12-07T06:00:00.000Z',
          endsAt: '2026-12-07T06:30:00.000Z',
          status: 'available',
        },
      ],
    },
  ],
}

const booking: Booking = {
  id: '018f5e2a-6f1a-7b3c-8d4e-5f60718293a4',
  startsAt: '2026-12-07T06:00:00.000Z',
  endsAt: '2026-12-07T06:30:00.000Z',
  guestName: 'Анна',
  guestEmail: 'anna@example.com',
  createdAt: '2026-12-06T10:00:00.000Z',
}

const createBookingInput: CreateBookingRequest = {
  startsAt: '2026-12-07T06:00:00.000Z',
  guestName: 'Анна',
  guestEmail: 'anna@example.com',
}

const bookingsResponse: BookingsResponse = {
  items: [booking],
  total: 1,
  limit: 50,
  offset: 50,
  timezone: 'Europe/Moscow',
}

describe('getSlots', () => {
  it('запрашивает слоты через внедрённый fetch и возвращает тело ответа', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(slotsResponse)))

    await expect(getSlots({ fetchImpl })).resolves.toEqual(slotsResponse)

    expect(fetchImpl).toHaveBeenCalledWith('/api/slots', expect.objectContaining({ method: 'GET' }))
  })

  it('по умолчанию использует globalThis.fetch и базу /api', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(slotsResponse)))
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(fetchImpl)

    await expect(getSlots()).resolves.toEqual(slotsResponse)

    expect(fetchSpy).toHaveBeenCalledWith('/api/slots', expect.objectContaining({ method: 'GET' }))
  })

  it('позволяет заменить базу API для тестов', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(slotsResponse)))

    await getSlots({ fetchImpl, basePath: '/custom/api/' })

    expect(fetchImpl).toHaveBeenCalledWith(
      '/custom/api/slots',
      expect.objectContaining({ method: 'GET' }),
    )
  })
})

describe('createBooking', () => {
  it.each([200, 201])('отправляет данные гостя и разбирает ответ %i', async (status) => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(booking), { status }))

    await expect(createBooking(createBookingInput, { fetchImpl })).resolves.toEqual(booking)

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/bookings',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createBookingInput),
      }),
    )
  })
})

describe('getBookings', () => {
  it('передаёт limit и offset в query и возвращает страницу записей', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(bookingsResponse)))

    await expect(getBookings({ limit: 50, offset: 50 }, { fetchImpl })).resolves.toEqual(
      bookingsResponse,
    )

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/bookings?limit=50&offset=50',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('не добавляет query, если параметры не переданы', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(bookingsResponse)))

    await getBookings({}, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/bookings',
      expect.objectContaining({ method: 'GET' }),
    )
  })
})

describe('ошибки API', () => {
  it('превращает 409 в ApiError с кодом и сообщением из конверта', async () => {
    const message = 'Это время уже занято. Выберите другой слот.'
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { code: 'SLOT_TAKEN', message } }), { status: 409 }),
    )

    const result = createBooking(createBookingInput, { fetchImpl })

    await expect(result).rejects.toBeInstanceOf(ApiError)
    await expect(result).rejects.toMatchObject({
      name: 'ApiError',
      code: 'SLOT_TAKEN',
      message,
      status: 409,
    })
  })

  it('сохраняет details ошибки 400 по полям формы', async () => {
    const message = 'Проверьте поля формы.'
    const details = {
      guestName: 'Укажите имя.',
      guestEmail: 'Укажите корректный email.',
    }
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { code: 'VALIDATION_FAILED', message, details } }), {
          status: 400,
        }),
    )

    const result = createBooking(createBookingInput, { fetchImpl })

    await expect(result).rejects.toBeInstanceOf(ApiError)
    await expect(result).rejects.toMatchObject({
      name: 'ApiError',
      code: 'VALIDATION_FAILED',
      message,
      status: 400,
      details,
    })
  })

  it.each([
    ['', 503, 'SERVICE_UNAVAILABLE', 'Сервис временно недоступен, попробуйте ещё раз.'],
    ['не json', 500, 'INTERNAL_ERROR', 'Не удалось выполнить запрос. Попробуйте ещё раз.'],
  ])(
    'превращает неразборчивое тело ошибки %j в ApiError с запасным текстом',
    async (body, status, code, message) => {
      const fetchImpl = vi.fn(async () => new Response(body, { status }))

      const result = getSlots({ fetchImpl })

      await expect(result).rejects.toBeInstanceOf(ApiError)
      await expect(result).rejects.toMatchObject({
        name: 'ApiError',
        code,
        message,
        status,
        details: undefined,
      })
    },
  )

  it('оборачивает сбой транспорта в NetworkError', async () => {
    const cause = new TypeError('Failed to fetch')
    const fetchImpl = vi.fn(async () => {
      throw cause
    })

    const result = getSlots({ fetchImpl })

    await expect(result).rejects.toBeInstanceOf(NetworkError)
    await expect(result).rejects.toMatchObject({
      name: 'NetworkError',
      cause,
    })
  })
})
