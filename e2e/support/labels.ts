import type { components } from '../../types/api'

type SlotDay = components['schemas']['SlotDay']

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
] as const

const WEEKDAYS_NOMINATIVE = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
] as const

/** `09:30` в таймзоне расписания — через тот же Intl, что и на фронтенде. */
export function formatTime(isoDateTime: string, timeZone: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(isoDateTime))
}

/** `09:00–09:30`. */
export function formatSlotRange(startsAt: string, endsAt: string, timeZone: string): string {
  return `${formatTime(startsAt, timeZone)}–${formatTime(endsAt, timeZone)}`
}

/** Сегодняшняя дата `YYYY-MM-DD` в таймзоне расписания. */
export function todayInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: 'year' | 'month' | 'day'): string =>
    parts.find((item) => item.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Название дня недели в именительном падеже: `суббота`. */
export function weekdayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)).getUTCDay()

  return WEEKDAYS_NOMINATIVE[weekday] ?? ''
}

/** «18 свободных слотов», «1 свободный слот», «3 свободных слота». */
export function freeSlotsLabel(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} свободный слот`
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} свободных слота`
  }

  return `${count} свободных слотов`
}

/** Число свободных Слотов дня; для отсутствующего дня — 0. */
export function countAvailableSlots(day: SlotDay | undefined): number {
  return day?.slots.filter((slot) => slot.status === 'available').length ?? 0
}

/**
 * Полная подпись дня для скринридера — та же, что строит
 * `frontend/src/lib/calendar.ts` и выводит `BookingCalendar`.
 */
export function dayAriaLabel(date: string, freeSlots: number | null, isToday: boolean): string {
  const [, month, day] = date.split('-')
  const monthName = month === undefined ? '' : (MONTHS_GENITIVE[Number(month) - 1] ?? '')
  const parts = [`${Number(day)} ${monthName}`, weekdayName(date)]

  if (isToday) {
    parts.push('сегодня')
  }

  parts.push(freeSlots === null ? 'недоступно' : freeSlotsLabel(freeSlots))

  return parts.join(', ')
}
