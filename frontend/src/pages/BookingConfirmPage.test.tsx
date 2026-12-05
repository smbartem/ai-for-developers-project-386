import { StrictMode } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { components } from '../../../types/api.js'
import { AppRoutes } from '../AppRoutes'
import { LocationProbe } from '../test/LocationProbe'
import { renderWithRouter } from '../test/renderWithRouter'

type Booking = components['schemas']['Booking']
type SlotDay = components['schemas']['SlotDay']
type SlotStatus = components['schemas']['SlotStatus']
type SlotsResponse = components['schemas']['SlotsResponse']

const CONFIRM_PATH = '/booking/confirm?date=2026-12-07&startsAt=2026-12-07T06:00:00.000Z'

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
  days: [createDay('2026-12-07', ['available', 'available', 'taken'])],
}

const booking: Booking = {
  id: '3f2b1c4d-0000-4000-8000-000000000001',
  startsAt: '2026-12-07T06:00:00.000Z',
  endsAt: '2026-12-07T06:30:00.000Z',
  guestName: 'Иван',
  guestEmail: 'ivan@example.com',
  createdAt: '2026-12-01T10:00:00.000Z',
}

function stubBookingApi(initial: SlotsResponse = slotsResponse) {
  let slots = initial
  const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      return new Response(JSON.stringify(booking), { status: 201 })
    }

    return new Response(JSON.stringify(slots))
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    fetchMock,
    setSlots(next: SlotsResponse) {
      slots = next
    },
  }
}

function errorResponse(status: number, code: string, message: string, details?: object) {
  return new Response(JSON.stringify({ error: { code, message, details } }), { status })
}

function renderBooking(path = CONFIRM_PATH) {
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

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Подтверждение и успех', () => {
  it('UI-08: /booking/confirm запрашивает слоты один раз и показывает дату, время и форму', async () => {
    const { fetchMock } = stubBookingApi()
    renderBooking()

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Подтверждение записи',
    })
    expect(heading).toHaveFocus()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/slots', expect.objectContaining({ method: 'GET' }))

    expect(screen.getByText('7 декабря 2026')).toBeInTheDocument()
    expect(screen.getByText('09:00–09:30')).toBeInTheDocument()
    expect(screen.getByLabelText('Имя')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Изменить' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Подтвердить запись' })).toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent('/booking/confirm?date=2026-12-07')
  })

  it('UI-08: в StrictMode подтверждение не зависает на загрузке', async () => {
    const { fetchMock } = stubBookingApi()
    renderWithRouter(
      <StrictMode>
        <AppRoutes />
      </StrictMode>,
      CONFIRM_PATH,
    )

    expect(await screen.findByLabelText('Имя')).toBeInTheDocument()
    expect(screen.queryByText('Загружаем расписание')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST')).toHaveLength(1)
  })

  it('UI-08: занятый слот возвращает на /booking с выбранной датой и баннером', async () => {
    stubBookingApi()
    renderBooking('/booking/confirm?date=2026-12-07&startsAt=2026-12-07T07:00:00.000Z')

    expect(
      await screen.findByText('Выбранное время недоступно, выберите другое.'),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
    expect(currentLocation()).not.toHaveTextContent('startsAt=')
    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
  })

  it('UI-08: без startsAt возвращает на /booking с той же датой', async () => {
    stubBookingApi()
    renderBooking('/booking/confirm?date=2026-12-07')

    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
    expect(await screen.findByText('7 декабря 2026')).toBeInTheDocument()
  })

  it('UI-08: неизвестная дата возвращает на /booking, где открывается D1', async () => {
    stubBookingApi()
    renderBooking('/booking/confirm?date=2020-01-01&startsAt=2020-01-01T06:00:00.000Z')

    expect(
      await screen.findByText('Эта дата вне окна записи, ближайшая доступная — 7 декабря 2026'),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
  })

  it('UI-08: «Изменить» возвращает выбор со слотом и сохраняет черновик', async () => {
    stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })

    await user.type(screen.getByLabelText('Имя'), '  Иван  ')
    await user.type(screen.getByLabelText('Email'), '  ivan@example.com  ')
    await user.click(screen.getByRole('button', { name: 'Изменить' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись на звонок' }),
    ).toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent(
      '/booking?date=2026-12-07&startsAt=2026-12-07T06:00:00.000Z',
    )

    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
    expect(within(group).getByRole('radio', { name: '09:00–09:30, свободно' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Продолжить' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Имя')).toHaveValue('  Иван  ')
    expect(screen.getByLabelText('Email')).toHaveValue('ivan@example.com')
  })

  it.each([
    ['пустое', '   ', 'Укажите имя.'],
    ['слишком длинное', 'а'.repeat(101), 'Имя должно быть не длиннее 100 символов.'],
  ])(
    'UI-09: %s имя показывает ошибку на blur и связывает её с полем',
    async (_label, value, message) => {
      stubBookingApi()
      const user = userEvent.setup()
      renderBooking()

      const name = await screen.findByLabelText('Имя')
      await user.type(name, value)
      await user.tab()

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(name).toHaveAttribute('aria-invalid', 'true')
      const describedBy = name.getAttribute('aria-describedby')
      expect(describedBy).not.toBeNull()
      const error = document.getElementById(describedBy ?? '')
      expect(error).toHaveTextContent(message)
      expect(error).toHaveAttribute('role', 'alert')
    },
  )

  it.each([
    ['пустой', '   ', 'Укажите email.'],
    ['короче 3 символов', 'ab', 'Укажите корректный email.'],
    ['некорректный', 'ivan@example', 'Укажите корректный email.'],
    ['слишком длинный', `${'a'.repeat(250)}@ex.com`, 'Email слишком длинный.'],
  ])('UI-09: %s email показывает ошибку на blur', async (_label, value, message) => {
    stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    const email = await screen.findByLabelText('Email')
    await user.type(email, value)
    await user.tab()

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(document.getElementById(email.getAttribute('aria-describedby') ?? '')).toHaveTextContent(
      message,
    )
  })

  it('UI-09: пока печатают, ошибка не появляется', async () => {
    stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    const name = await screen.findByLabelText('Имя')
    await user.type(name, ' ')

    expect(screen.queryByText('Укажите имя.')).not.toBeInTheDocument()
    expect(name).toHaveAttribute('aria-invalid', 'false')
  })

  it('UI-09: submit показывает все ошибки и переводит фокус на первое невалидное поле', async () => {
    const { fetchMock } = stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText('Укажите имя.')).toBeInTheDocument()
    expect(screen.getByText('Укажите email.')).toBeInTheDocument()
    expect(screen.getByLabelText('Имя')).toHaveFocus()
    expect(fetchMock.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true)
  })

  it('UI-09: Enter отправляет, кнопка блокируется с «Отправляем…», 201 ведёт на успех', async () => {
    let resolvePost!: (response: Response) => void
    const fetchMock = vi.fn((_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Promise<Response>((resolve) => {
          resolvePost = resolve
        })
      }

      return Promise.resolve(new Response(JSON.stringify(slotsResponse)))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), '  Иван  ')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com{enter}')

    const submitting = await screen.findByRole('button', { name: 'Отправляем…' })
    expect(submitting).toBeDisabled()

    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(postCall).toBeDefined()
    expect(postCall?.[0]).toBe('/api/bookings')
    expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
      startsAt: '2026-12-07T06:00:00.000Z',
      guestName: 'Иван',
      guestEmail: 'ivan@example.com',
    })

    resolvePost(new Response(JSON.stringify(booking), { status: 201 }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись подтверждена. До встречи!' }),
    ).toHaveFocus()
    expect(currentLocation()).toHaveTextContent('/booking/success')
  })

  it.each([200, 201])('UI-10: ответ %s тоже ведёт на экран успеха', async (status) => {
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify(booking), { status })
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Запись подтверждена. До встречи!',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Записаться ещё' })).toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent('/booking/success')
  })

  it('UI-11: прямой заход на /booking/success возвращает на /booking', async () => {
    const { fetchMock } = stubBookingApi()
    renderBooking('/booking/success')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись на звонок' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Запись подтверждена. До встречи!')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    })
    expect(fetchMock.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true)
  })

  it('UI-11: «Записаться ещё» очищает выбор и черновик', async () => {
    stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    await screen.findByRole('heading', { level: 1, name: 'Запись подтверждена. До встречи!' })
    await user.click(screen.getByRole('button', { name: 'Записаться ещё' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись на звонок' }),
    ).toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
    expect(currentLocation()).not.toHaveTextContent('startsAt=')

    const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
    await user.click(within(group).getByRole('radio', { name: '09:00–09:30, свободно' }))
    await user.click(screen.getByRole('button', { name: 'Продолжить' }))

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    expect(screen.getByLabelText('Имя')).toHaveValue('')
    expect(screen.getByLabelText('Email')).toHaveValue('')
  })

  it('UI-13: тексты успеха по глоссарию, без «брони»', async () => {
    stubBookingApi()
    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    expect(screen.queryByText(/бронь|бронирован/i)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText('Запись подтверждена. До встречи!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Записаться ещё' })).toBeInTheDocument()
    expect(screen.queryByText(/бронь|бронирован/i)).not.toBeInTheDocument()
  })

  it('UI-10: 400 с неизвестным полем показывает его сообщение баннером и фокусирует', async () => {
    const details = { startsAt: 'Сервер: выберите другое время.' }
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return errorResponse(400, 'VALIDATION_FAILED', 'Проверьте поля формы.', details)
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent(details.startsAt)
    expect(banner).toHaveFocus()
    expect(screen.queryByText('Не удалось отправить. Попробуйте ещё раз.')).not.toBeInTheDocument()
    expect(currentLocation()).toHaveTextContent('/booking/confirm?date=2026-12-07')
  })

  it('UI-10: 400 раскладывает известные details по полям и показывает неизвестные баннером', async () => {
    const details = {
      guestName: 'Сервер: укажите имя.',
      startsAt: 'Сервер: выберите другое время.',
    }
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return errorResponse(400, 'VALIDATION_FAILED', 'Проверьте поля формы.', details)
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    const name = screen.getByLabelText('Имя')
    await user.type(name, 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText(details.guestName)).toBeInTheDocument()
    expect(screen.getByText(details.startsAt)).toBeInTheDocument()
    expect(name).toHaveFocus()
  })

  it('UI-07: после ошибки загрузки aria-busy сбрасывается', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    renderBooking()

    const page = screen.getByRole('region', { name: 'Подтверждение записи' })
    expect(
      await screen.findByText(
        'Не удалось загрузить расписание. Проверьте соединение и попробуйте ещё раз.',
      ),
    ).toBeInTheDocument()
    expect(page).toHaveAttribute('aria-busy', 'false')
  })

  it('UI-10: 400 раскладывает details по обоим полям, сохраняет значения и фокусирует имя', async () => {
    const details = {
      guestName: 'Сервер: укажите имя.',
      guestEmail: 'Сервер: укажите корректный email.',
    }
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return errorResponse(400, 'VALIDATION_FAILED', 'Проверьте поля формы.', details)
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    const name = screen.getByLabelText('Имя')
    const email = screen.getByLabelText('Email')
    await user.type(name, 'Иван')
    await user.type(email, 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText(details.guestName)).toBeInTheDocument()
    expect(screen.getByText(details.guestEmail)).toBeInTheDocument()
    expect(name).toHaveFocus()
    expect(name).toHaveValue('Иван')
    expect(email).toHaveValue('ivan@example.com')
    expect(currentLocation()).toHaveTextContent('/booking/confirm?date=2026-12-07')
  })

  it('UI-10: 400 с одним полем показывает его ошибку и фокусирует email', async () => {
    const details = { guestEmail: 'Сервер: укажите корректный email.' }
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return errorResponse(400, 'VALIDATION_FAILED', 'Проверьте поля формы.', details)
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    const name = screen.getByLabelText('Имя')
    const email = screen.getByLabelText('Email')
    await user.type(name, 'Иван')
    await user.type(email, 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText(details.guestEmail)).toBeInTheDocument()
    expect(screen.queryByText('Сервер: укажите имя.')).not.toBeInTheDocument()
    expect(email).toHaveFocus()
    expect(name).toHaveValue('Иван')
    expect(email).toHaveValue('ivan@example.com')
    expect(currentLocation()).toHaveTextContent('/booking/confirm?date=2026-12-07')
  })

  it.each([
    ['409', 'SLOT_TAKEN', 'Это время уже занято. Выберите другой слот.'],
    ['422', 'SLOT_UNAVAILABLE', 'Это время недоступно для записи. Выберите другое.'],
  ])(
    'UI-10: %s показывает текст API баннером, возвращает на /booking без слота и перезапрашивает дни',
    async (status, code, message) => {
      const setItem = vi.spyOn(window.sessionStorage, 'setItem')
      const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          return errorResponse(Number(status), code, message)
        }

        return new Response(JSON.stringify(slotsResponse))
      })
      vi.stubGlobal('fetch', fetchMock)

      const user = userEvent.setup()
      renderBooking()

      await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
      await user.type(screen.getByLabelText('Имя'), 'Иван')
      await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
      await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

      const banner = await screen.findByRole('alert')
      expect(banner).toHaveTextContent(message)
      await waitFor(() => {
        expect(currentLocation()).toHaveTextContent('/booking?date=2026-12-07')
      })
      expect(banner).toHaveFocus()
      expect(currentLocation()).not.toHaveTextContent('startsAt=')
      expect(
        screen.getByRole('heading', { level: 1, name: 'Запись на звонок' }),
      ).toBeInTheDocument()

      const group = await screen.findByRole('group', { name: 'Слоты на 7 декабря' })
      expect(within(group).queryAllByRole('radio', { checked: true })).toHaveLength(0)
      expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

      const getCalls = fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST')
      expect(getCalls).toHaveLength(2)
      expect(setItem).not.toHaveBeenCalled()

      await user.click(within(group).getByRole('radio', { name: '09:00–09:30, свободно' }))
      await user.click(screen.getByRole('button', { name: 'Продолжить' }))

      await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
      expect(screen.getByLabelText('Имя')).toHaveValue('Иван')
      expect(screen.getByLabelText('Email')).toHaveValue('ivan@example.com')
      expect(setItem).not.toHaveBeenCalled()
    },
  )

  it.each([
    {
      label: '500',
      fail: () =>
        errorResponse(500, 'INTERNAL_ERROR', 'Не удалось выполнить запрос. Попробуйте ещё раз.'),
    },
    {
      label: '503',
      fail: () =>
        errorResponse(
          503,
          'SERVICE_UNAVAILABLE',
          'Сервис временно недоступен, попробуйте ещё раз.',
        ),
    },
    {
      label: 'сеть',
      fail: () => {
        throw new TypeError('Failed to fetch')
      },
    },
  ])('UI-10: $label показывает баннер и «Повторить», не теряя значения', async ({ fail }) => {
    let postAttempts = 0
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        postAttempts += 1

        if (postAttempts === 1) {
          return fail()
        }

        return new Response(JSON.stringify(booking), { status: 201 })
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(await screen.findByText('Не удалось отправить. Попробуйте ещё раз.')).toBeInTheDocument()
    expect(screen.getByLabelText('Имя')).toHaveValue('Иван')
    expect(screen.getByLabelText('Email')).toHaveValue('ivan@example.com')
    expect(currentLocation()).toHaveTextContent('/booking/confirm?date=2026-12-07')

    const retry = screen.getByRole('button', { name: 'Повторить' })
    await user.click(retry)

    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(posts).toHaveLength(2)
    expect(JSON.parse(String(posts[0]?.[1]?.body))).toEqual({
      startsAt: '2026-12-07T06:00:00.000Z',
      guestName: 'Иван',
      guestEmail: 'ivan@example.com',
    })
    expect(JSON.parse(String(posts[1]?.[1]?.body))).toEqual({
      startsAt: '2026-12-07T06:00:00.000Z',
      guestName: 'Иван',
      guestEmail: 'ivan@example.com',
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись подтверждена. До встречи!' }),
    ).toBeInTheDocument()
  })

  it('UI-14: после успеха перезапрашивает слоты и показывает обновлённое «Свободно N»', async () => {
    const updatedSlots: SlotsResponse = {
      timezone: 'Europe/Moscow',
      days: [createDay('2026-12-07', ['taken', 'available', 'taken'])],
    }
    let created = false
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        created = true
        return new Response(JSON.stringify(booking), { status: 201 })
      }

      return new Response(JSON.stringify(created ? updatedSlots : slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись подтверждена. До встречи!' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Свободно 1')).toBeInTheDocument()
    expect(screen.getByText('7 декабря 2026')).toBeInTheDocument()
    expect(screen.getByText('09:00–09:30')).toBeInTheDocument()
    expect(screen.getByText('30 минут')).toBeInTheDocument()

    const getCalls = fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST')
    expect(getCalls).toHaveLength(2)
  })

  it('UI-14: при сбое перезапроса показывает успех и «—» вместо числа свободных', async () => {
    let created = false
    const fetchMock = vi.fn(async (_input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        created = true
        return new Response(JSON.stringify(booking), { status: 201 })
      }

      if (created) {
        throw new TypeError('Failed to fetch')
      }

      return new Response(JSON.stringify(slotsResponse))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderBooking()

    await screen.findByRole('heading', { level: 1, name: 'Подтверждение записи' })
    await user.type(screen.getByLabelText('Имя'), 'Иван')
    await user.type(screen.getByLabelText('Email'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Запись подтверждена. До встречи!' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Свободно —')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Записаться ещё' })).toBeInTheDocument()
  })
})
