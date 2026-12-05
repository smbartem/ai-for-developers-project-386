import { StrictMode } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { components } from '../../../types/api.js'
import { AppRoutes } from '../AppRoutes'
import { LocationProbe } from '../test/LocationProbe'
import { renderWithRouter } from '../test/renderWithRouter'

type SlotDay = components['schemas']['SlotDay']
type SlotStatus = components['schemas']['SlotStatus']
type SlotsResponse = components['schemas']['SlotsResponse']

beforeEach(() => {
  // 01:00 MSK 26 февраля — в UTC ещё 25 февраля, поэтому проверяем московскую дату.
  vi.setSystemTime(new Date('2026-02-25T22:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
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

function createWindowDays(
  startDate: string,
  count: number,
  availableByDate: Readonly<Record<string, number>> = {},
  defaultAvailable = 18,
): SlotDay[] {
  const start = Date.parse(`${startDate}T00:00:00.000Z`)

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const available = availableByDate[date] ?? defaultAvailable
    const statuses = Array.from(
      { length: 18 },
      (_, slotIndex): SlotStatus => (slotIndex < available ? 'available' : 'taken'),
    )

    return createDay(date, statuses)
  })
}

function statusesWithAvailable(available: number): SlotStatus[] {
  return Array.from(
    { length: 18 },
    (_, index): SlotStatus => (index < available ? 'available' : 'taken'),
  )
}

// Окно 27 февраля — 12 марта пересекает границу месяца.
const monthResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: createWindowDays('2026-02-27', 14, {
    '2026-02-27': 3,
    '2026-03-12': 0,
  }),
}

const slotPanelResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: [
    createDay(
      '2026-12-07',
      Array.from({ length: 18 }, (_, index): SlotStatus => (index === 1 ? 'taken' : 'available')),
    ),
    createDay('2026-12-08', statusesWithAvailable(5)),
  ],
}

const bookedDayResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: [
    createDay('2026-12-07', statusesWithAvailable(0)),
    createDay('2026-12-08', statusesWithAvailable(18)),
  ],
}

const bookedWindowResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: createWindowDays('2026-12-07', 14, {}, 0),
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

  it('UI-01: в StrictMode страница не зависает и делает один запрос', async () => {
    const fetchMock = stubSlotsFetch()
    renderWithRouter(
      <StrictMode>
        <AppRoutes />
      </StrictMode>,
      '/booking',
    )

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST')).toHaveLength(1)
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

  it('UI-02: календарь — таблица Пн–Вс со всем месяцем и днями соседних месяцев', async () => {
    stubSlotsFetch(monthResponse)
    renderBooking('/booking?date=2026-02-27')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    const table = await screen.findByRole('table', { name: /Февраль 2026/ })
    expect(table.querySelector('caption')).toHaveTextContent('Февраль 2026')

    for (const weekday of ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']) {
      expect(within(table).getByRole('columnheader', { name: weekday })).toBeInTheDocument()
    }

    expect(
      within(table).getByRole('button', { name: /^1 февраля, воскресенье/ }),
    ).toBeInTheDocument()
    expect(within(table).getByRole('button', { name: /^28 февраля, суббота/ })).toBeInTheDocument()
    expect(
      within(table).getByRole('button', { name: '26 января, понедельник, недоступно' }),
    ).toBeDisabled()
    expect(
      within(table).getByRole('button', {
        name: '1 марта, воскресенье, 18 свободных слотов',
      }),
    ).toBeEnabled()
  })

  it('UI-02: сегодня подписано и недоступно, выходные не выделены, у дней окна есть «N сл.»', async () => {
    stubSlotsFetch(monthResponse)
    renderBooking('/booking?date=2026-02-27')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: /Февраль 2026/ })

    const today = within(table).getByRole('button', {
      name: '26 февраля, четверг, сегодня, недоступно',
    })
    expect(today).toBeDisabled()
    expect(today).toHaveAttribute('aria-current', 'date')
    expect(today).toHaveTextContent('сегодня')

    const availableDay = within(table).getByRole('button', {
      name: '27 февраля, пятница, 3 свободных слота',
    })
    expect(availableDay).toBeEnabled()
    expect(availableDay).toHaveTextContent('3 сл.')
    expect(availableDay).toHaveAttribute('aria-pressed', 'true')

    expect(within(table).getByRole('button', { name: /^28 февраля, суббота/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(within(table).getByRole('button', { name: /^28 февраля, суббота/ })).toHaveTextContent(
      '18 сл.',
    )
  })

  it('UI-02: стрелки переключают месяц и неактивны, если в соседнем месяце нет дней окна', async () => {
    const fetchMock = stubSlotsFetch(monthResponse)
    const user = userEvent.setup()
    renderBooking('/booking?date=2026-02-27')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    await screen.findByRole('table', { name: /Февраль 2026/ })

    const previous = screen.getByRole('button', { name: 'Предыдущий месяц' })
    const next = screen.getByRole('button', { name: 'Следующий месяц' })
    expect(previous).toBeDisabled()
    expect(next).toBeEnabled()

    await user.click(next)

    const march = screen.getByRole('table', { name: /Март 2026/ })
    expect(
      within(march).getByRole('button', { name: '12 марта, четверг, 0 свободных слотов' }),
    ).toBeEnabled()
    expect(
      within(march).getByRole('button', { name: '13 марта, пятница, недоступно' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Предыдущий месяц' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Следующий месяц' })).toBeDisabled()

    expect(currentLocation()).toHaveTextContent('/booking?date=2026-02-27')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Предыдущий месяц' }))

    expect(screen.getByRole('table', { name: /Февраль 2026/ })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-02: клик по дню выбирает его, сбрасывает слот и не делает запрос', async () => {
    const fetchMock = stubSlotsFetch(monthResponse)
    const user = userEvent.setup()
    renderBooking('/booking?date=2026-02-27&startsAt=2026-02-27T06:00:00.000Z')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(await screen.findByText('09:00')).toBeInTheDocument()

    const table = await screen.findByRole('table', { name: /Февраль 2026/ })
    await user.click(
      within(table).getByRole('button', { name: '1 марта, воскресенье, 18 свободных слотов' }),
    )

    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-03-01')
    })
    expect(currentLocation()).not.toHaveTextContent('startsAt=')
    expect(screen.queryByText('09:00')).not.toBeInTheDocument()

    const march = screen.getByRole('table', { name: /Март 2026/ })
    expect(
      within(march).getByRole('button', { name: '1 марта, воскресенье, 18 свободных слотов' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-02: календарь показывает месяц выбранной даты', async () => {
    stubSlotsFetch(monthResponse)
    renderBooking('/booking?date=2026-03-05')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    const table = await screen.findByRole('table', { name: /Март 2026/ })
    expect(
      within(table).getByRole('button', { name: '5 марта, четверг, 18 свободных слотов' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('UI-03: показывает 18 слотов по возрастанию, занятые недоступны', async () => {
    const fetchMock = stubSlotsFetch(slotPanelResponse)
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
    const radios = within(group).getAllByRole('radio')

    expect(radios).toHaveLength(18)
    const startsAtValues = radios.map((radio) => (radio as HTMLInputElement).value)
    expect(startsAtValues).toEqual([...startsAtValues].sort())

    expect(radios[0]).toHaveAccessibleName('09:00–09:30, свободно')
    expect(radios[17]).toHaveAccessibleName('17:30–18:00, свободно')

    const taken = within(group).getByRole('radio', { name: '09:30–10:00, занято' })
    expect(taken).toBeDisabled()
    expect(within(group).getAllByText('Занято')).toHaveLength(1)
    expect(within(group).getAllByText('Свободно')).toHaveLength(17)

    expect(within(group).queryAllByRole('radio', { checked: true })).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-03: выбор слота включает «Продолжить» и ведёт на подтверждение', async () => {
    stubSlotsFetch(slotPanelResponse)
    const user = userEvent.setup()
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })

    await user.click(within(group).getByRole('radio', { name: '09:00–09:30, свободно' }))

    expect(within(group).getByRole('radio', { name: '09:00–09:30, свободно' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Продолжить' }))

    expect(currentLocation()).toHaveTextContent(
      '/booking/confirm?date=2026-12-07&startsAt=2026-12-07T06:00:00.000Z',
    )
  })

  it('UI-04: смена дня сбрасывает слот и обновляет счётчик без запроса', async () => {
    const fetchMock = stubSlotsFetch(slotPanelResponse)
    const user = userEvent.setup()
    renderBooking('/booking?date=2026-12-07&startsAt=2026-12-07T06:00:00.000Z')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(await screen.findByText('Свободно 17')).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Слоты на 7 декабря' })).getByRole('radio', {
        name: '09:00–09:30, свободно',
      }),
    ).toBeChecked()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeEnabled()

    const table = screen.getByRole('table', { name: /Декабрь 2026/ })
    await user.click(within(table).getByRole('button', { name: /^8 декабря, вторник/ }))

    expect(await screen.findByText('Свободно 5')).toBeInTheDocument()
    const nextGroup = await screen.findByRole('group', { name: 'Слоты на 8 декабря' })
    expect(within(nextGroup).queryAllByRole('radio', { checked: true })).toHaveLength(0)
    expect(within(nextGroup).getAllByRole('radio')).toHaveLength(18)
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    expect(screen.getByText(/Выбранное время/)).toHaveTextContent('—')

    expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-08')
    expect(currentLocation()).not.toHaveTextContent('startsAt=')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('UI-05: «Информация» показывает дату, время, «Свободно N», «30 минут» и таймзону', async () => {
    stubSlotsFetch(slotPanelResponse)
    renderBooking('/booking?date=2026-12-07&startsAt=2026-12-07T06:00:00.000Z')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    expect(await screen.findByText('7 декабря 2026')).toBeInTheDocument()
    const info = screen.getByRole('region', { name: 'Информация' })
    expect(within(info).getByText('7 декабря 2026')).toBeInTheDocument()
    expect(within(info).getByText('09:00')).toBeInTheDocument()
    expect(within(info).getByText('Свободно 17')).toBeInTheDocument()
    expect(within(info).getByText('30 минут')).toBeInTheDocument()
    expect(await screen.findByText('Время — Москва (UTC+3)')).toBeInTheDocument()
  })

  it('UI-05: неизвестную IANA-зону показывает как есть', async () => {
    stubSlotsFetch({ timezone: 'Asia/Tokyo', days: slotPanelResponse.days })
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(await screen.findByText('Время — Asia/Tokyo')).toBeInTheDocument()
  })

  it('UI-06: день без свободных слотов показывает текст и блокирует продолжение', async () => {
    stubSlotsFetch(bookedDayResponse)
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
    const radios = within(group).getAllByRole('radio')
    expect(radios).toHaveLength(18)
    for (const radio of radios) {
      expect(radio).toBeDisabled()
    }

    expect(within(group).getAllByText('Занято')).toHaveLength(18)
    expect(screen.getByText('На этот день нет свободных слотов')).toBeInTheDocument()
    expect(screen.getByText('Свободно 0')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    expect(
      screen.queryByText('На ближайшие две недели свободных слотов нет'),
    ).not.toBeInTheDocument()
  })

  it('UI-06: если заняты все 14 дней, показывает баннер и текст дня', async () => {
    stubSlotsFetch(bookedWindowResponse)
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    expect(screen.getByText('На ближайшие две недели свободных слотов нет')).toBeInTheDocument()
    expect(await screen.findByText('На этот день нет свободных слотов')).toBeInTheDocument()
    expect(screen.getByText('Свободно 0')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
  })

  it('UI-12: слоты — радиогруппа, выбор озвучивается через aria-live', async () => {
    stubSlotsFetch(slotPanelResponse)
    const user = userEvent.setup()
    renderBooking('/booking?date=2026-12-07')

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 2, name: 'Информация' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Календарь' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Статус слотов' })).toBeInTheDocument()

    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
    expect(within(group).getAllByRole('radio')).toHaveLength(18)

    await user.click(within(group).getByRole('radio', { name: '09:00–09:30, свободно' }))

    expect(screen.getByText('Выбрано 09:00–09:30')).toHaveAttribute('aria-live', 'polite')
  })
})
