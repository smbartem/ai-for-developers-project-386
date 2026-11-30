import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from './test/renderWithRouter'
import { AppRoutes } from './AppRoutes'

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
    renderApp()

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Записаться' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на встречу' })).toBeInTheDocument()
  })

  it('открывает админку из шапки', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('link', { name: 'Админка' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Админка' })).toBeInTheDocument()
  })

  it('переносит фокус в основной контент после перехода', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('link', { name: 'Админка' }))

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
