import type { components } from '../../types/api'
import { API_URL } from './env'

type SlotsResponse = components['schemas']['SlotsResponse']
type Slot = components['schemas']['Slot']
type SlotDay = components['schemas']['SlotDay']

export interface SlotTarget {
  readonly day: SlotDay
  readonly slot: Slot
  readonly timezone: string
}

/** Число свободных Слотов дня; для отсутствующего дня — 0. */
export function countAvailableSlots(day: SlotDay | undefined): number {
  return day?.slots.filter((slot) => slot.status === 'available').length ?? 0
}

/** Читает окно записи из реального API — без фиксированных дат. */
export async function fetchSlots(): Promise<SlotsResponse> {
  const response = await fetch(`${API_URL}/api/slots`)

  if (!response.ok) {
    throw new Error(`GET /api/slots вернул ${response.status}`)
  }

  return (await response.json()) as SlotsResponse
}

/** Первый свободный Слот дня D2: день после завтрашнего. */
export async function findFreeSlotOnSecondDay(): Promise<SlotTarget> {
  const data = await fetchSlots()
  const day = data.days[1]

  if (day === undefined) {
    throw new Error('API вернул окно записи короче двух дней')
  }

  const slot = day.slots.find((candidate) => candidate.status === 'available')

  if (slot === undefined) {
    throw new Error(`На ${day.date} нет свободных Слотов`)
  }

  return { day, slot, timezone: data.timezone }
}
