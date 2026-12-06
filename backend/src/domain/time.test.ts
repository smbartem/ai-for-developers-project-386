import { describe, expect, it } from 'vitest'

import { MOSCOW_TIME_ZONE, moscowTimeToInstant, startOfMoscowDay, toMoscowDay } from './time.js'

describe('Время', () => {
  it('SLOT-10: полночь в Москве наступает в 21:00Z предыдущего дня', () => {
    expect(MOSCOW_TIME_ZONE).toBe('Europe/Moscow')
    expect(toMoscowDay(Date.parse('2026-03-27T20:59:59Z'))).toBe('2026-03-27')
    expect(toMoscowDay(Date.parse('2026-03-27T21:00:00Z'))).toBe('2026-03-28')
  })

  it('SLOT-10: границы дня в Москве переводятся в UTC без сдвига', () => {
    expect(startOfMoscowDay('2026-03-28')).toBe(Date.parse('2026-03-27T21:00:00Z'))
    expect(moscowTimeToInstant('2026-03-28', 0, 0)).toBe(Date.parse('2026-03-27T21:00:00Z'))
    expect(moscowTimeToInstant('2026-03-28', 9, 0)).toBe(Date.parse('2026-03-28T06:00:00Z'))
  })
})
