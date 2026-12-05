import { MONTHS_GENITIVE } from './date'

/** Месяц календаря: `month` — от 1 (январь) до 12 (декабрь). */
export interface CalendarMonth {
  year: number
  month: number
}

export const MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const

/** Заголовки колонок таблицы, неделя с понедельника. */
export const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

/** Полные названия дней недели по индексу `Date#getUTCDay`: 0 — воскресенье. */
const WEEKDAYS_NOMINATIVE = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
] as const

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

function isoDateFromUtcMilliseconds(milliseconds: number): string {
  return new Date(milliseconds).toISOString().slice(0, 10)
}

function utcMilliseconds(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day)
}

/** Разбирает `YYYY-MM-DD` в год и номер месяца. */
export function monthOfDate(date: string): CalendarMonth {
  const [year, month] = date.split('-')

  return { year: Number(year), month: Number(month) }
}

/** Сдвигает месяц на `delta`; учитывает переход через границу года. */
export function shiftMonth(month: CalendarMonth, delta: number): CalendarMonth {
  const index = month.year * 12 + (month.month - 1) + delta
  const year = Math.floor(index / 12)
  const monthIndex = ((index % 12) + 12) % 12

  return { year, month: monthIndex + 1 }
}

/** Проверяет, относится ли дата `YYYY-MM-DD` к месяцу. */
export function isDateInMonth(date: string, month: CalendarMonth): boolean {
  const parsed = monthOfDate(date)

  return parsed.year === month.year && parsed.month === month.month
}

/** Строки недель Пн–Вс на весь месяц, включая дни соседних месяцев. */
export function buildMonthWeeks(month: CalendarMonth): string[][] {
  const firstDay = new Date(utcMilliseconds(month.year, month.month, 1))
  const offset = (firstDay.getUTCDay() + 6) % 7
  const daysInMonth = new Date(utcMilliseconds(month.year, month.month + 1, 0)).getUTCDate()
  const weeksCount = Math.ceil((offset + daysInMonth) / 7)
  const start = utcMilliseconds(month.year, month.month, 1 - offset)
  const weeks: string[][] = []

  for (let weekIndex = 0; weekIndex < weeksCount; weekIndex += 1) {
    const week: string[] = []

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      week.push(
        isoDateFromUtcMilliseconds(start + (weekIndex * 7 + dayIndex) * MILLISECONDS_PER_DAY),
      )
    }

    weeks.push(week)
  }

  return weeks
}

/** Сегодняшняя дата `YYYY-MM-DD` в указанной таймзоне. */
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

/** Число дня месяца без ведущего нуля. */
export function dayNumber(date: string): number {
  return Number(date.slice(8, 10))
}

/** Название дня недели в именительном падеже: `суббота`. */
export function weekdayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(utcMilliseconds(year ?? 0, month ?? 1, day ?? 1)).getUTCDay()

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

/**
 * Полная подпись дня для скринридера.
 *
 * `freeSlots` равен `null` для недоступного дня.
 */
export function dayAriaLabel(date: string, freeSlots: number | null, isToday: boolean): string {
  const { month } = monthOfDate(date)
  const monthName = MONTHS_GENITIVE[month - 1] ?? ''
  const parts = [`${dayNumber(date)} ${monthName}`, weekdayName(date)]

  if (isToday) {
    parts.push('сегодня')
  }

  parts.push(freeSlots === null ? 'недоступно' : freeSlotsLabel(freeSlots))

  return parts.join(', ')
}
