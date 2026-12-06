import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { components } from '../../../types/api.js'
import { AppRoutes } from '../AppRoutes'
import { delay, http, HttpResponse, server } from '../test/msw'
import { renderWithRouter } from '../test/renderWithRouter'

type Booking = components['schemas']['Booking']
type BookingsResponse = components['schemas']['BookingsResponse']

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const firstBooking: Booking = {
  id: '018f5e2a-6f1a-7b3c-8d4e-5f60718293a4',
  startsAt: '2026-12-07T06:00:00.000Z',
  endsAt: '2026-12-07T06:30:00.000Z',
  guestName: 'Анна Смирнова',
  guestEmail: 'anna@example.com',
  createdAt: '2026-12-06T10:00:00.000Z',
}

const secondBooking: Booking = {
  id: '018f5e2a-6f1a-7b3c-8d4e-5f60718293a5',
  startsAt: '2026-12-07T06:30:00.000Z',
  endsAt: '2026-12-07T07:00:00.000Z',
  guestName: 'Борис Петров',
  guestEmail: 'boris@example.com',
  createdAt: '2026-12-06T11:00:00.000Z',
}

const bookingsResponse: BookingsResponse = {
  items: [firstBooking, secondBooking],
  total: 2,
  limit: 50,
  offset: 0,
  timezone: 'Europe/Moscow',
}

const emptyResponse: BookingsResponse = {
  items: [],
  total: 0,
  limit: 50,
  offset: 0,
  timezone: 'Europe/Moscow',
}

function mockBookings(response: BookingsResponse = bookingsResponse) {
  server.use(http.get('/api/bookings', ({ response: respond }) => respond(200).json(response)))
  return vi.spyOn(globalThis, 'fetch')
}

function makeBooking(index: number): Booking {
  const startMs = Date.UTC(2026, 11, 7, 6, 0) + index * 30 * 60 * 1000

  return {
    id: `booking-${index}`,
    startsAt: new Date(startMs).toISOString(),
    endsAt: new Date(startMs + 30 * 60 * 1000).toISOString(),
    guestName: `Гость ${index}`,
    guestEmail: `guest${index}@example.com`,
    createdAt: '2026-12-06T10:00:00.000Z',
  }
}

function makeBookings(count: number, from = 0): Booking[] {
  return Array.from({ length: count }, (_, index) => makeBooking(from + index))
}

function bookedPage(offset: number, limit: number, total: number): BookingsResponse {
  return {
    items: makeBookings(Math.max(0, Math.min(limit, total - offset)), offset),
    total,
    limit,
    offset,
    timezone: 'Europe/Moscow',
  }
}

/** Отдаёт страницы по limit/offset из фиксированного набора Записей. */
function mockPagedBookings(total: number) {
  server.use(
    http.get('/api/bookings', ({ query, response }) => {
      const limit = Number(query.get('limit') ?? 0)
      const offset = Number(query.get('offset') ?? 0)
      return response(200).json(bookedPage(offset, limit, total))
    }),
  )
  return vi.spyOn(globalThis, 'fetch')
}

function renderAdmin() {
  return renderWithRouter(<AppRoutes />, '/admin')
}

describe('Предстоящие записи', () => {
  it('ADM-01: показывает заголовок, строку таймзоны и кнопку «Обновить»', async () => {
    const fetchMock = mockBookings()
    renderAdmin()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Предстоящие записи' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Время — Москва (UTC+3)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument()

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings?limit=50&offset=0',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('ADM-01: для неизвестной таймзоны показывает исходное значение', async () => {
    mockBookings({ ...emptyResponse, timezone: 'UTC' })
    renderAdmin()

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(screen.getByText('Время — UTC')).toBeInTheDocument()
  })

  it('ADM-02: выводит карточки списком с именем, email и датами в Москве', async () => {
    mockBookings()
    renderAdmin()

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()

    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items).toHaveLength(2)

    const [first, second] = items
    expect(first).toBeDefined()
    expect(second).toBeDefined()

    expect(
      within(first!).getByRole('heading', { level: 2, name: 'Анна Смирнова' }),
    ).toBeInTheDocument()
    expect(within(first!).getByText('anna@example.com')).toBeInTheDocument()
    expect(within(first!).queryByRole('link', { name: 'anna@example.com' })).not.toBeInTheDocument()

    const slotTime = within(first!).getByText('2026-12-07-09:00')
    expect(slotTime.tagName).toBe('TIME')
    expect(slotTime).toHaveAttribute('datetime', '2026-12-07T06:00:00.000Z')

    const createdAt = within(first!).getByText('06.12.2026, 13:00')
    expect(createdAt.tagName).toBe('TIME')
    expect(createdAt).toHaveAttribute('datetime', '2026-12-06T10:00:00.000Z')

    expect(
      within(second!).getByRole('heading', { level: 2, name: 'Борис Петров' }),
    ).toBeInTheDocument()
    expect(within(second!).getByText('2026-12-07-09:30')).toBeInTheDocument()
  })

  it('ADM-04: показывает skeleton и aria-busy во время первой загрузки', async () => {
    server.use(
      http.get('/api/bookings', async ({ response }) => {
        await delay(500)
        return response(200).json(bookingsResponse)
      }),
    )
    vi.spyOn(globalThis, 'fetch')

    const { container } = renderAdmin()
    const page = screen.getByRole('region', { name: 'Предстоящие записи' })

    expect(page).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Загружаем записи')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(3)
    expect(screen.getByText('Время — Москва (UTC+3)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument()

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(page).toHaveAttribute('aria-busy', 'false')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(0)
  })

  it('ADM-04: показывает пустое состояние со ссылкой «Записаться»', async () => {
    mockBookings(emptyResponse)
    renderAdmin()

    expect(await screen.findByText('Пока нет предстоящих записей.')).toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Записаться' }),
    ).toHaveAttribute('href', '/booking')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('ADM-04: ошибка догрузки оставляет список и повторяет ту же страницу', async () => {
    const loadMoreErrorText = 'Не удалось загрузить ещё записи. Попробуйте ещё раз.'
    let attempts = 0
    server.use(
      http.get('/api/bookings', ({ query, response }) => {
        attempts += 1

        if (attempts === 2) {
          return HttpResponse.error()
        }

        const offset = Number(query.get('offset') ?? 0)
        return response(200).json(bookedPage(offset, 50, 100))
      }),
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText('Показано 50 из 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))

    expect(await screen.findByText(loadMoreErrorText)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(loadMoreErrorText)
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(50)
    expect(screen.getByRole('button', { name: 'Показать ещё' })).toBeInTheDocument()
    expect(screen.getByText('Показано 50 из 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    await waitFor(() =>
      expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(100),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/bookings?limit=50&offset=50',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(screen.queryByText(loadMoreErrorText)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument()
  })

  it('ADM-04: «Обновить» блокируется, показывает «Обновляем…» и сбрасывает список', async () => {
    let attempts = 0
    server.use(
      http.get('/api/bookings', async ({ query, response }) => {
        attempts += 1

        if (attempts === 3) {
          await delay(500)
        }

        const offset = Number(query.get('offset') ?? 0)
        return response(200).json(bookedPage(offset, 50, 120))
      }),
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText('Показано 50 из 120')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))
    expect(await screen.findByText('Показано 100 из 120')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Обновить' }))

    expect(screen.getByRole('button', { name: 'Обновляем…' })).toBeDisabled()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(100)

    expect(await screen.findByText('Показано 50 из 120')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(50)
    expect(screen.getByRole('button', { name: 'Обновить' })).not.toBeDisabled()
    expect(screen.getByRole('button', { name: 'Обновить' })).toHaveFocus()
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/bookings?limit=50&offset=0',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('ADM-04: ошибка «Обновить» оставляет список и повторяет обновление', async () => {
    const refreshErrorText = 'Не удалось обновить записи. Попробуйте ещё раз.'
    let attempts = 0
    server.use(
      http.get('/api/bookings', async ({ query, response }) => {
        attempts += 1

        if (attempts === 2) {
          return response(500).json({
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
            },
          })
        }

        if (attempts === 3) {
          await delay(500)
        }

        const offset = Number(query.get('offset') ?? 0)
        return response(200).json(bookedPage(offset, 50, attempts === 1 ? 2 : 0))
      }),
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText('Гость 0')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Обновить' }))

    expect(await screen.findByText(refreshErrorText)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(refreshErrorText)
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Обновить' })).not.toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(screen.getByRole('button', { name: 'Обновляем…' })).toBeDisabled()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2)

    expect(await screen.findByText('Пока нет предстоящих записей.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByText(refreshErrorText)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/bookings?limit=50&offset=0',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('ADM-04: показывает ошибку первой загрузки и повторяет запрос', async () => {
    const loadErrorMessage =
      'Не удалось загрузить записи. Проверьте соединение и попробуйте ещё раз.'
    let attempts = 0
    server.use(
      http.get('/api/bookings', ({ response }) => {
        attempts += 1

        if (attempts === 1) {
          return HttpResponse.error()
        }

        return response(200).json(bookingsResponse)
      }),
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText(loadErrorMessage)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(loadErrorMessage)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Предстоящие записи' }),
    ).toBeInTheDocument()
  })

  it('ADM-03: дописывает страницы по 50 и скрывает счётчик в конце', async () => {
    const fetchMock = mockPagedBookings(120)
    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText('Показано 50 из 120')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(50)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/bookings?limit=50&offset=0',
      expect.objectContaining({ method: 'GET' }),
    )

    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))

    expect(await screen.findByText('Показано 100 из 120')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(100)
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/bookings?limit=50&offset=50',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent('Загружено ещё 50 записей')
    expect(screen.getByRole('button', { name: 'Показать ещё' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))

    await waitFor(() =>
      expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(120),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/bookings?limit=50&offset=100',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(screen.queryByText('Показано 120 из 120')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Загружено ещё 20 записей')
  })

  it('ADM-06: не обновляет список по таймеру и фокусу, запись исчезает после «Обновить»', async () => {
    const startedBooking = makeBooking(0)
    const upcomingBooking = makeBooking(1)
    let attempts = 0
    server.use(
      http.get('/api/bookings', ({ response }) => {
        attempts += 1

        if (attempts === 1) {
          return response(200).json({
            items: [startedBooking, upcomingBooking],
            total: 2,
            limit: 50,
            offset: 0,
            timezone: 'Europe/Moscow',
          })
        }

        return response(200).json({
          items: [upcomingBooking],
          total: 1,
          limit: 50,
          offset: 0,
          timezone: 'Europe/Moscow',
        })
      }),
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const user = userEvent.setup()
    renderAdmin()

    expect(await screen.findByText('Гость 0')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.useFakeTimers()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000)
    })
    act(() => {
      window.dispatchEvent(new Event('focus'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    vi.useRealTimers()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Гость 0')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Обновить' }))

    await waitFor(() => expect(screen.queryByText('Гость 0')).not.toBeInTheDocument())
    expect(screen.getByText('Гость 1')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('ADM-07: ссылка в шапке называется «Предстоящие записи»', async () => {
    mockBookings(emptyResponse)
    renderAdmin()

    const navigation = screen.getByRole('navigation', { name: 'Основная навигация' })
    expect(within(navigation).getByRole('link', { name: 'Предстоящие записи' })).toHaveAttribute(
      'href',
      '/admin',
    )
    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
  })
})
