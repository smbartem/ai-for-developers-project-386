import { describe, expect, it } from 'vitest'

import { getBookingWindow } from './booking-window.js'
import { startOfMoscowDay } from './time.js'

describe('Окно записи', () => {
  it('SLOT-02: за секунду до полуночи D1 — завтрашний день по Москве', () => {
    const window = getBookingWindow(Date.parse('2026-03-27T20:59:59Z'))

    expect(window[0]).toBe('2026-03-28')
  })

  it('SLOT-02: ровно в полночь по Москве окно сдвигается на день', () => {
    const window = getBookingWindow(Date.parse('2026-03-27T21:00:00Z'))

    expect(window[0]).toBe('2026-03-29')
  })

  it('SLOT-02: в окне ровно 14 дат, D14 — через 13 дней после D1', () => {
    const window = getBookingWindow(Date.parse('2026-03-27T20:59:59Z'))

    expect(window).toHaveLength(14)
    expect(window[13]).toBe('2026-04-10')
    expect(startOfMoscowDay('2026-04-10') - startOfMoscowDay('2026-03-28')).toBe(
      13 * 24 * 60 * 60 * 1000,
    )
  })

  it('SLOT-04: сегодняшний день исключён, выходные включены', () => {
    const window = getBookingWindow(Date.parse('2026-03-27T10:00:00Z'))

    expect(window).not.toContain('2026-03-27')
    expect(window).toContain('2026-03-28')
    expect(window).toContain('2026-03-29')
  })

  it('SLOT-04: лид-тайма нет — даже ранним утром D1 остаётся завтрашним днём', () => {
    const window = getBookingWindow(Date.parse('2026-03-28T00:00:01Z'))

    expect(window[0]).toBe('2026-03-29')
    expect(window).not.toContain('2026-03-28')
  })
})
