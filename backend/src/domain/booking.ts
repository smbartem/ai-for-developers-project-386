import { getBookingWindow } from './booking-window.js'
import { getDaySlots, WORKDAY_END_HOUR, WORKDAY_START_HOUR } from './slot-grid.js'
import { startOfMoscowDay, toMoscowDay } from './time.js'

export interface Interval {
  start: number
  end: number
}

export function intervalsOverlap(first: Interval, second: Interval): boolean {
  return first.start < second.end && first.end > second.start
}

export function normalizeGuestName(name: string): string {
  return name.trim()
}

export function normalizeGuestEmail(email: string): string {
  return email.trim().toLowerCase()
}

export interface GuestFields {
  guestName: string
  guestEmail: string
}

export type ValidationDetails = Partial<Record<keyof GuestFields, string>>

export const GUEST_NAME_MAX_LENGTH = 100
export const GUEST_EMAIL_MIN_LENGTH = 3
export const GUEST_EMAIL_MAX_LENGTH = 254
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateGuestFields({ guestName, guestEmail }: GuestFields): ValidationDetails {
  const details: ValidationDetails = {}
  const normalizedName = normalizeGuestName(guestName)
  const normalizedEmail = normalizeGuestEmail(guestEmail)

  if (normalizedName.length === 0) {
    details.guestName = 'Укажите имя.'
  } else if (normalizedName.length > GUEST_NAME_MAX_LENGTH) {
    details.guestName = 'Имя должно быть не длиннее 100 символов.'
  }

  if (normalizedEmail.length === 0) {
    details.guestEmail = 'Укажите email.'
  } else if (normalizedEmail.length < GUEST_EMAIL_MIN_LENGTH) {
    details.guestEmail = 'Укажите корректный email.'
  } else if (normalizedEmail.length > GUEST_EMAIL_MAX_LENGTH) {
    details.guestEmail = 'Email слишком длинный.'
  } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
    details.guestEmail = 'Укажите корректный email.'
  }

  return details
}

/**
 * Причина, по которой время недоступно для новой Записи.
 *
 * Наружу не отдаётся: маршрут пишет её в лог, а клиент получает только
 * `422 SLOT_UNAVAILABLE`.
 */
export type SlotUnavailableReason = 'past' | 'beyond_window' | 'off_grid' | 'outside_hours'

const MINUTE_MS = 60 * 1000

/**
 * Возвращает причину недоступности старта Слота или `null`, если Слот доступен.
 *
 * Проверки идут от самой грубой к самой точной: прошлое → Окно записи →
 * Рабочие часы → сетка Слотов.
 */
export function getSlotUnavailabilityReason(
  nowMs: number,
  startsAt: number,
): SlotUnavailableReason | null {
  if (startsAt < nowMs) {
    return 'past'
  }

  const day = toMoscowDay(startsAt)

  if (!getBookingWindow(nowMs).includes(day)) {
    return 'beyond_window'
  }

  const minutesFromDayStart = (startsAt - startOfMoscowDay(day)) / MINUTE_MS

  if (
    minutesFromDayStart < WORKDAY_START_HOUR * 60 ||
    minutesFromDayStart >= WORKDAY_END_HOUR * 60
  ) {
    return 'outside_hours'
  }

  return getDaySlots(day).some((slot) => slot.startsAt === startsAt) ? null : 'off_grid'
}
