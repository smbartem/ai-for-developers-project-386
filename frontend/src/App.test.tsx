import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { components } from '../../types/api.js'
import { http, server } from './test/msw'
import { renderWithRouter } from './test/renderWithRouter'
import { AppRoutes } from './AppRoutes'

type BookingsResponse = components['schemas']['BookingsResponse']
type SlotsResponse = components['schemas']['SlotsResponse']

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

function useBookingsResponse(response: BookingsResponse = emptyBookingsResponse) {
  server.use(http.get('/api/bookings', ({ response: respond }) => respond(200).json(response)))
}

function useSlotsResponse() {
  server.use(http.get('/api/slots', ({ response }) => response(200).json(slotsResponse)))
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
    useSlotsResponse()
    renderApp()

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Записаться' }))

    expect(await screen.findByText('Расписание загружено')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
  })

  it('открывает предстоящие записи из шапки', async () => {
    const user = userEvent.setup()
    useBookingsResponse()
    renderApp()

    await user.click(screen.getByRole('link', { name: 'Предстоящие записи' }))

    expect(
      screen.getByRole('heading', { level: 1, name: 'Предстоящие записи' }),
    ).toBeInTheDocument()
  })

  it('переносит фокус в основной контент после перехода', async () => {
    const user = userEvent.setup()
    useBookingsResponse()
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
