import { describe, expect, it } from 'vitest'

import { getDaySlots, SLOT_DURATION_MS, SLOTS_PER_DAY } from './slot-grid.js'
import { moscowTimeToInstant, toMoscowDay } from './time.js'

describe('Сетка Слотов', () => {
  it('SLOT-03: в выходной день 18 Слотов с 09:00 до 17:30 по Москве, по возрастанию', () => {
    const slots = getDaySlots('2026-03-28')

    expect(SLOTS_PER_DAY).toBe(18)
    expect(slots).toHaveLength(18)
    expect(slots[0]?.startsAt).toBe(Date.parse('2026-03-28T06:00:00Z'))
    expect(slots.at(-1)?.startsAt).toBe(Date.parse('2026-03-28T14:30:00Z'))
    expect(slots.map((slot) => slot.startsAt)).toStrictEqual(
      Array.from(
        { length: 18 },
        (_, index) => Date.parse('2026-03-28T06:00:00Z') + index * 30 * 60 * 1000,
      ),
    )
  })

  it('SLOT-03: endsAt каждого Слота равен startsAt + 30 минут', () => {
    const slots = getDaySlots('2026-03-28')

    expect(SLOT_DURATION_MS).toBe(30 * 60 * 1000)
    for (const slot of slots) {
      expect(slot.endsAt).toBe(slot.startsAt + SLOT_DURATION_MS)
    }
  })

  it('SLOT-10: 09:00 по Москве — это 06:00Z, границы дня не съезжают', () => {
    const slots = getDaySlots('2026-03-28')

    expect(slots[0]?.startsAt).toBe(moscowTimeToInstant('2026-03-28', 9, 0))
    expect(slots[0]?.startsAt).toBe(Date.parse('2026-03-28T06:00:00Z'))
    expect(slots.at(-1)?.endsAt).toBe(Date.parse('2026-03-28T15:00:00Z'))
    for (const slot of slots) {
      expect(toMoscowDay(slot.startsAt)).toBe('2026-03-28')
      expect(toMoscowDay(slot.endsAt - 1)).toBe('2026-03-28')
    }
  })

  it('SLOT-03: длительность — константа, лишний аргумент не меняет Слот', () => {
    const withDuration = getDaySlots as (
      day: string,
      durationMs?: number,
    ) => ReturnType<typeof getDaySlots>

    const slots = withDuration('2026-03-28', 60 * 60 * 1000)

    expect(getDaySlots.length).toBe(1)
    expect(slots).toHaveLength(SLOTS_PER_DAY)
    for (const slot of slots) {
      expect(slot.endsAt - slot.startsAt).toBe(SLOT_DURATION_MS)
    }
  })
})
