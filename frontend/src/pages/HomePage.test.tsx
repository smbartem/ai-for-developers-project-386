import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import { HomePage } from './HomePage'

function renderHomePage() {
  return renderWithRouter(<HomePage />)
}

describe('HomePage', () => {
  it('показывает название сервиса и описание', () => {
    renderHomePage()

    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeInTheDocument()
    expect(screen.getByText(/Запишитесь на встречу за минуту/)).toBeInTheDocument()
  })

  it('ведёт на страницу записи', () => {
    renderHomePage()

    expect(screen.getByRole('link', { name: 'Записаться' })).toHaveAttribute('href', '/booking')
  })

  it('перечисляет возможности сервиса', () => {
    renderHomePage()

    const features = screen.getAllByRole('listitem')

    expect(features).toHaveLength(3)
    expect(features[0]).toHaveTextContent('Выбор типа встречи и удобного времени')
    expect(features[1]).toHaveTextContent('Быстрая запись с подтверждением')
    expect(features[2]).toHaveTextContent('Управление типами встреч')
  })
})
