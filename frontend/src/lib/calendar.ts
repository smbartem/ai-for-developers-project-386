import { MONTHS_GENITIVE } from './date'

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

/** Миллисекунды UTC для даты `YYYY-MM-DD`. */
function dateUtcMilliseconds(date: string): number {
  const [year, month, day] = date.split('-').map(Number)

  return utcMilliseconds(year ?? 0, month ?? 1, day ?? 1)
}

/** Номер дня недели с понедельника: 0 — понедельник, 6 — воскресенье. */
function mondayBasedWeekday(date: string): number {
  return (new Date(dateUtcMilliseconds(date)).getUTCDay() + 6) % 7
}

/** Разбирает `YYYY-MM-DD` в год и номер месяца. */
export function monthOfDate(date: string): { year: number; month: number } {
  const [year, month] = date.split('-')

  return { year: Number(year), month: Number(month) }
}

/**
 * Строки недель Пн–Вс, в которые попадают дни окна.
 *
 * Клетки за пределами переданных дат — `null`: это фон для выравнивания
 * недели, а не недоступные дни.
 */
export function buildWeekRows(dates: readonly string[]): (string | null)[][] {
  const first = dates[0]
  const last = dates[dates.length - 1]

  if (first === undefined || last === undefined) {
    return []
  }

  const windowDates = new Set(dates)
  const start = dateUtcMilliseconds(first) - mondayBasedWeekday(first) * MILLISECONDS_PER_DAY
  const end = dateUtcMilliseconds(last) + (6 - mondayBasedWeekday(last)) * MILLISECONDS_PER_DAY
  const weeks: (string | null)[][] = []
  let week: (string | null)[] = []

  for (let milliseconds = start; milliseconds <= end; milliseconds += MILLISECONDS_PER_DAY) {
    const date = isoDateFromUtcMilliseconds(milliseconds)
    week.push(windowDates.has(date) ? date : null)

    if (week.length === 7) {
      weeks.push(week)
      week = []
    }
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
  const weekday = new Date(dateUtcMilliseconds(date)).getUTCDay()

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
