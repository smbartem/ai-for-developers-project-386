import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Booking, BookingsResponse } from '../../../types/api-types'
import { AppRoutes } from '../AppRoutes'
import { renderWithRouter } from '../test/renderWithRouter'

afterEach(() => {
  vi.unstubAllGlobals()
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

function stubBookingsFetch(response: BookingsResponse = bookingsResponse) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(response)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderAdmin() {
  return renderWithRouter(<AppRoutes />, '/admin')
}

describe('Предстоящие записи', () => {
  it('ADM-01: показывает заголовок, строку таймзоны и кнопку «Обновить»', async () => {
    const fetchMock = stubBookingsFetch()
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
    stubBookingsFetch({ ...emptyResponse, timezone: 'UTC' })
    renderAdmin()

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(screen.getByText('Время — UTC')).toBeInTheDocument()
  })

  it('ADM-02: выводит карточки списком с именем, email и датами в Москве', async () => {
    stubBookingsFetch()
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
    let resolveFetch!: (response: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve
          }),
      ),
    )

    const { container } = renderAdmin()
    const page = screen.getByRole('region', { name: 'Предстоящие записи' })

    expect(page).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Загружаем записи')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(3)
    expect(screen.getByText('Время — Москва (UTC+3)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument()

    resolveFetch(new Response(JSON.stringify(bookingsResponse)))

    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
    expect(page).toHaveAttribute('aria-busy', 'false')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(0)
  })

  it('ADM-04: показывает пустое состояние со ссылкой «Записаться»', async () => {
    stubBookingsFetch(emptyResponse)
    renderAdmin()

    expect(await screen.findByText('Пока нет предстоящих записей.')).toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Записаться' }),
    ).toHaveAttribute('href', '/booking')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('ADM-04: показывает ошибку первой загрузки и повторяет запрос', async () => {
    const loadErrorMessage =
      'Не удалось загрузить записи. Проверьте соединение и попробуйте ещё раз.'
    const fetchMock = vi.fn()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(bookingsResponse)))
    vi.stubGlobal('fetch', fetchMock)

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

  it('ADM-07: ссылка в шапке называется «Предстоящие записи»', async () => {
    stubBookingsFetch(emptyResponse)
    renderAdmin()

    const navigation = screen.getByRole('navigation', { name: 'Основная навигация' })
    expect(within(navigation).getByRole('link', { name: 'Предстоящие записи' })).toHaveAttribute(
      'href',
      '/admin',
    )
    expect(await screen.findByText('Записи загружены')).toBeInTheDocument()
  })
})
