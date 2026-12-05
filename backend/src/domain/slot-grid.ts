import { moscowTimeToInstant } from './time.js'

export const SLOT_DURATION_MINUTES = 30
export const SLOT_DURATION_MS = SLOT_DURATION_MINUTES * 60 * 1000
export const SLOTS_PER_DAY = 18

export const WORKDAY_START_HOUR = 9
export const WORKDAY_END_HOUR = 18

export interface SlotInstant {
  readonly startsAt: number
  readonly endsAt: number
}

export function getDaySlots(day: string): SlotInstant[] {
  return Array.from({ length: SLOTS_PER_DAY }, (_, index) => {
    const minutesFromStart = index * SLOT_DURATION_MINUTES
    const startsAt = moscowTimeToInstant(
      day,
      WORKDAY_START_HOUR + Math.floor(minutesFromStart / 60),
      minutesFromStart % 60,
    )

    return { startsAt, endsAt: startsAt + SLOT_DURATION_MS }
  })
}
