import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { components } from '../../types/api.js'
import { renderWithRouter } from './test/renderWithRouter'
import { AppRoutes } from './AppRoutes'

type BookingsResponse = components['schemas']['BookingsResponse']
type SlotsResponse = components['schemas']['SlotsResponse']

afterEach(() => {
  vi.unstubAllGlobals()
})

const slotsResponse: SlotsResponse = {
  timezone: 'Europe/Moscow',
  days: [{ date: '2026-12-07', slots: [] }],
}

const emptyBookingsResponse: BookingsResponse = {
  items: [],
  total: 0,
  limit: 50,
  offset: 0,
  timezone: 'Europe/Moscow',
}

function stubBookingsFetch(response: BookingsResponse = emptyBookingsResponse) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(response))),
  )
}

function renderApp(initialPath = '/') {
  return renderWithRouter(<AppRoutes />, initialPath)
}

describe('App', () => {
  it('открывает главную по корневому адресу', () => {
    renderApp()

    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeInTheDocument()
  })

  it('ведёт с главной на страницу записи', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(slotsResponse))),
    )
    renderApp()

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Записаться' }))

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
  })

  it('открывает предстоящие записи из шапки', async () => {
    const user = userEvent.setup()
    stubBookingsFetch()
    renderApp()

    await user.click(screen.getByRole('link', { name: 'Предстоящие записи' }))

    expect(
      screen.getByRole('heading', { level: 1, name: 'Предстоящие записи' }),
    ).toBeInTheDocument()
  })

  it('переносит фокус в основной контент после перехода', async () => {
    const user = userEvent.setup()
    stubBookingsFetch()
    renderApp()

    await user.click(screen.getByRole('link', { name: 'Предстоящие записи' }))

    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('не переносит фокус при первой загрузке', () => {
    renderApp()

    expect(screen.getByRole('main')).not.toHaveFocus()
  })

  it('показывает 404 на неизвестном адресе', () => {
    renderApp('/no-such-page')

    expect(
      screen.getByRole('heading', { level: 1, name: 'Страница не найдена' }),
    ).toBeInTheDocument()
  })
})
