import type { components } from '../../../types/api.js'

type SlotDay = components['schemas']['SlotDay']

/** Число свободных Слотов дня; для отсутствующего дня — 0. */
export function countAvailableSlots(day: SlotDay | undefined): number {
  return day?.slots.filter((slot) => slot.status === 'available').length ?? 0
}
