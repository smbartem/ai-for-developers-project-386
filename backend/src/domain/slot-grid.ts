import { OWNER_PROFILE } from '../config.js'
import { moscowTimeToInstant } from './time.js'

export const SLOT_DURATION_MINUTES = 30
export const SLOT_DURATION_MS = SLOT_DURATION_MINUTES * 60 * 1000

export const WORKDAY_START_MINUTES =
  OWNER_PROFILE.workdayStart.hour * 60 + OWNER_PROFILE.workdayStart.minute
export const WORKDAY_END_MINUTES =
  OWNER_PROFILE.workdayEnd.hour * 60 + OWNER_PROFILE.workdayEnd.minute

export const WORKDAY_START_HOUR = Math.floor(WORKDAY_START_MINUTES / 60)
export const WORKDAY_END_HOUR = Math.floor(WORKDAY_END_MINUTES / 60)

export const SLOTS_PER_DAY = (WORKDAY_END_MINUTES - WORKDAY_START_MINUTES) / SLOT_DURATION_MINUTES

export interface SlotInstant {
  readonly startsAt: number
  readonly endsAt: number
}

export function getDaySlots(day: string): SlotInstant[] {
  return Array.from({ length: SLOTS_PER_DAY }, (_, index) => {
    const minutesFromDayStart = WORKDAY_START_MINUTES + index * SLOT_DURATION_MINUTES
    const startsAt = moscowTimeToInstant(
      day,
      Math.floor(minutesFromDayStart / 60),
      minutesFromDayStart % 60,
    )

    return { startsAt, endsAt: startsAt + SLOT_DURATION_MS }
  })
}
