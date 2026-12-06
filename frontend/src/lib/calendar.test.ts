import { describe, expect, it } from 'vitest'
import { buildWeekRows } from './calendar'
import { formatDateRangeRu } from './date'

function windowDates(start: string, count: number): string[] {
  const startMs = Date.parse(`${start}T00:00:00.000Z`)

  return Array.from({ length: count }, (_, index) =>
    new Date(startMs + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  )
}

describe('Строки недель Окна записи', () => {
  it('выравнивает дни по Пн–Вс и оставляет пустые клетки вне окна', () => {
    const weeks = buildWeekRows(windowDates('2026-02-27', 14))

    expect(weeks).toHaveLength(3)
    expect(weeks[0]).toEqual([null, null, null, null, '2026-02-27', '2026-02-28', '2026-03-01'])
    expect(weeks[2]).toEqual([
      '2026-03-09',
      '2026-03-10',
      '2026-03-11',
      '2026-03-12',
      null,
      null,
      null,
    ])
  })

  it('окно из двух полных недель не оставляет пустых клеток', () => {
    const weeks = buildWeekRows(windowDates('2026-12-07', 14))

    expect(weeks).toHaveLength(2)
    expect(weeks.flat().every((date) => date !== null)).toBe(true)
  })

  it('без дней возвращает пустой список', () => {
    expect(buildWeekRows([])).toEqual([])
  })
})

describe('Подпись диапазона дат', () => {
  it('склеивает дни одного месяца', () => {
    expect(formatDateRangeRu('2026-12-07', '2026-12-20')).toBe('7–20 декабря 2026')
  })

  it('называет оба месяца на границе месяца', () => {
    expect(formatDateRangeRu('2026-02-27', '2026-03-12')).toBe('27 февраля – 12 марта 2026')
  })

  it('называет оба года на границе года', () => {
    expect(formatDateRangeRu('2026-12-28', '2027-01-10')).toBe('28 декабря 2026 – 10 января 2027')
  })

  it('возвращает исходные даты, если их не удалось разобрать', () => {
    expect(formatDateRangeRu('', '2026-12-20')).toBe(' – 2026-12-20')
  })
})
