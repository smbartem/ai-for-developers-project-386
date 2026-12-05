import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SlotDay, SlotStatus, SlotsResponse } from '../../../types/api-types'
import { AppRoutes } from '../AppRoutes'
import { LocationProbe } from '../test/LocationProbe'
import { renderWithRouter } from '../test/renderWithRouter'

afterEach(() => {
  vi.unstubAllGlobals()
})

function createDay(date: string, statuses: readonly SlotStatus[]): SlotDay {
  const dayStart = Date.parse(`${date}T06:00:00.000Z`)

  return {
    date,
    slots: statuses.map((status, index) => {
      const startsAt = new Date(dayStart + index * 30 * 60 * 1000).toISOString()

      return {
        startsAt,
        endsAt: new Date(Date.parse(startsAt) + 30 * 60 * 1000).toISOString(),
        status,
      }
    }),
  }
}

const slotsResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: [
    createDay('2026-12-07', ['available', 'available']),
    createDay('2026-12-08', ['taken', 'available']),
    createDay('2026-12-09', ['available']),
  ],
}

const loadErrorMessage =
  'Не удалось загрузить расписание. Проверьте соединение и попробуйте ещё раз.'

function stubSlotsFetch(response: SlotsResponse = slotsResponse) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(response)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderBooking(path = '/booking') {
  return renderWithRouter(
    <>
      <AppRoutes />
      <LocationProbe />
    </>,
    path,
  )
}

function currentLocation() {
  return screen.getByTestId('location')
}

describe('Страница записи', () => {
  it('UI-01: открывает /booking одним запросом, выбирает D1 и заменяет URL', async () => {
    const fetchMock = stubSlotsFetch()
    renderBooking()

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/slots', expect.objectContaining({ method: 'GET' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Информация' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Календарь' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Статус слотов' })).toBeInTheDocument()

    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
    expect(screen.getByText('7 декабря 2026')).toBeInTheDocument()
    expect(screen.getByText('2 сл.')).toBeInTheDocument()
  })

  it('UI-07: показывает skeleton и aria-busy, пока расписание загружается', async () => {
    let resolveFetch!: (response: Response) => void
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const { container } = renderBooking('/booking?date=2026-12-07')

    const page = screen.getByRole('region', { name: 'Запись на звонок' })

    expect(page).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Загружаем расписание')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(2)

    resolveFetch(new Response(JSON.stringify(slotsResponse)))

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(page).toHaveAttribute('aria-busy', 'false')
    expect(container.querySelectorAll('[data-skeleton]')).toHaveLength(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-07: показывает карточку ошибки и повторяет запрос по кнопке', async () => {
    let resolveRetry!: (response: Response) => void
    const fetchMock = vi.fn()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRetry = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText(loadErrorMessage)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(loadErrorMessage)
    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(screen.getByRole('region', { name: 'Запись на звонок' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Загружаем расписание')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    resolveRetry(new Response(JSON.stringify(slotsResponse)))

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
  })

  it.each([
    ['невалидная', '/booking?date=2020-01-01'],
    ['отсутствующая', '/booking'],
  ])('UI-07: %s date открывает D1 и поясняет замену', async (_label, path) => {
    const fetchMock = stubSlotsFetch()
    renderBooking(path)

    expect(
      await screen.findByText('Эта дата недоступна, открыт 7 декабря 2026'),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
    expect(screen.getByText('7 декабря 2026')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-01: дата из URL выбирается без повторного запроса', async () => {
    const fetchMock = stubSlotsFetch()
    renderBooking('/booking?date=2026-12-08')

    expect(await screen.findByText('8 декабря 2026')).toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-08')
    expect(screen.queryByText(/Эта дата недоступна/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['занятый', '2026-12-08T06:00:00.000Z'],
    ['отсутствующий', '2026-12-08T23:00:00.000Z'],
    ['из другого дня', '2026-12-07T06:00:00.000Z'],
  ])(
    'UI-07: %s startsAt сохраняет дату, сбрасывает слот и показывает баннер',
    async (_label, startsAt) => {
      const fetchMock = stubSlotsFetch()
      renderBooking(`/booking?date=2026-12-08&startsAt=${startsAt}`)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Выбранное время недоступно, выберите другое.',
      )
      expect(screen.getByText('8 декабря 2026')).toBeInTheDocument()
      expect(screen.queryByText('09:30')).not.toBeInTheDocument()
      await waitFor(() => {
        expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-08')
      })
      expect(currentLocation()).not.toHaveTextContent('startsAt=')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it('UI-07: свободный startsAt сохраняет выбор слота без баннера', async () => {
    const fetchMock = stubSlotsFetch()
    renderBooking('/booking?date=2026-12-08&startsAt=2026-12-08T06:30:00.000Z')

    expect(await screen.findByText('09:30')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(/Эта дата недоступна/)).not.toBeInTheDocument()
    expect(screen.getByText('8 декабря 2026')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
