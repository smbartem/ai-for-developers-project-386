import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import { HomePage } from './HomePage'

function renderHomePage() {
  return renderWithRouter(<HomePage />)
}

describe('HomePage', () => {
  it('показывает название сервиса и описание одного звонка', () => {
    renderHomePage()

    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeInTheDocument()
    expect(screen.getByText(/30-минутный звонок/)).toBeInTheDocument()
  })

  it('ведёт на страницу записи', () => {
    renderHomePage()

    expect(screen.getByRole('link', { name: 'Записаться' })).toHaveAttribute('href', '/booking')
  })

  it('перечисляет возможности сервиса без типов встреч и брони', () => {
    const { container } = renderHomePage()

    const features = screen.getAllByRole('listitem')

    expect(features).toHaveLength(3)
    expect(features[0]).toHaveTextContent('Один формат звонка длиной 30 минут')
    expect(features[1]).toHaveTextContent('Свободные слоты на ближайшие две недели')
    expect(features[2]).toHaveTextContent('Подтверждение записи и список предстоящих записей')

    expect(container).not.toHaveTextContent(/тип[а-я]* встреч|бронь|бронирован|событи/i)
  })
})
