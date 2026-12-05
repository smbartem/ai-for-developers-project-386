import { addDaysToDay, toMoscowDay } from './time.js'

export const BOOKING_WINDOW_DAYS = 14

export function getBookingWindow(nowMs: number): readonly string[] {
  const firstDay = addDaysToDay(toMoscowDay(nowMs), 1)

  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, index) => addDaysToDay(firstDay, index))
}
