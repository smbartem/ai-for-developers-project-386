import { OWNER_PROFILE } from '../config.js'
import { addDaysToDay, toMoscowDay } from './time.js'

export const BOOKING_WINDOW_DAYS = OWNER_PROFILE.bookingWindowDays

export function getBookingWindow(nowMs: number): readonly string[] {
  const firstDay = addDaysToDay(toMoscowDay(nowMs), 1)

  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, index) => addDaysToDay(firstDay, index))
}
