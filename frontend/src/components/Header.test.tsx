import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import { Header } from './Header'

function renderHeader() {
  return renderWithRouter(<Header />)
}

describe('Header', () => {
  it('ведёт на главную, запись и в админку', () => {
    renderHeader()

    expect(screen.getByRole('link', { name: 'Календарь звонков' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Записаться' })).toHaveAttribute('href', '/booking')
    expect(screen.getByRole('link', { name: 'Предстоящие записи' })).toHaveAttribute(
      'href',
      '/admin',
    )
  })

  it('открывает и закрывает меню по клику', async () => {
    const user = userEvent.setup()
    renderHeader()

    const toggle = screen.getByRole('button', { name: 'Открыть меню' })
    const navigation = screen.getByRole('navigation', { name: 'Основная навигация' })

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', navigation.id)

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('закрывает меню по Escape и возвращает фокус на кнопку', async () => {
    const user = userEvent.setup()
    renderHeader()

    const toggle = screen.getByRole('button', { name: 'Открыть меню' })
    await user.click(toggle)
    screen.getByRole('link', { name: 'Записаться' }).focus()
    await user.keyboard('{Escape}')

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
  })

  it('закрывает меню по клику вне шапки', async () => {
    const user = userEvent.setup()
    renderWithRouter(
      <>
        <Header />
        <p>Вне шапки</p>
      </>,
    )

    await user.click(screen.getByRole('button', { name: 'Открыть меню' }))
    await user.click(screen.getByText('Вне шапки'))

    expect(screen.getByRole('button', { name: 'Открыть меню' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('закрывает меню при смене маршрута', async () => {
    const user = userEvent.setup()
    renderWithRouter(
      <>
        <Header />
        <Link to="/admin">Перейти в админку</Link>
      </>,
    )

    await user.click(screen.getByRole('button', { name: 'Открыть меню' }))
    fireEvent.click(screen.getByRole('link', { name: 'Перейти в админку' }))

    expect(screen.getByRole('button', { name: 'Открыть меню' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('закрывает меню после перехода', async () => {
    const user = userEvent.setup()
    renderHeader()

    await user.click(screen.getByRole('button', { name: 'Открыть меню' }))
    await user.click(screen.getByRole('link', { name: 'Записаться' }))

    expect(screen.getByRole('button', { name: 'Открыть меню' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('закрывает меню при клике на логотип', async () => {
    const user = userEvent.setup()
    renderHeader()

    await user.click(screen.getByRole('button', { name: 'Открыть меню' }))
    await user.click(screen.getByRole('link', { name: 'Календарь звонков' }))

    expect(screen.getByRole('button', { name: 'Открыть меню' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('подсвечивает текущий раздел', () => {
    renderWithRouter(<Header />, '/booking')

    expect(screen.getByRole('link', { name: 'Записаться' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Предстоящие записи' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('подсвечивает админку на её странице', () => {
    renderWithRouter(<Header />, '/admin')

    expect(screen.getByRole('link', { name: 'Предстоящие записи' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Записаться' })).not.toHaveAttribute('aria-current')
  })

  it('не подсвечивает разделы на главной', () => {
    renderWithRouter(<Header />, '/')

    expect(screen.getByRole('link', { name: 'Записаться' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Предстоящие записи' })).not.toHaveAttribute(
      'aria-current',
    )
  })
})
