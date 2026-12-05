export const MONTHS_GENITIVE = [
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

/** Форматирует дату `YYYY-MM-DD` без года: `7 декабря`. */
export function formatDayMonthRu(date: string): string {
  const [, month, day] = date.split('-')
  const monthName = month === undefined ? undefined : MONTHS_GENITIVE[Number(month) - 1]

  if (day === undefined || monthName === undefined) {
    return date
  }

  return `${Number(day)} ${monthName}`
}

/** Форматирует дату `YYYY-MM-DD` по-русски: `7 декабря 2026`. */
export function formatDateRu(date: string): string {
  const [year, month, day] = date.split('-')
  const monthName = month === undefined ? undefined : MONTHS_GENITIVE[Number(month) - 1]

  if (year === undefined || day === undefined || monthName === undefined) {
    return date
  }

  return `${Number(day)} ${monthName} ${year}`
}

/** Форматирует ISO-время в таймзоне расписания: `09:30`. */
export function formatTime(isoDateTime: string, timeZone: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(isoDateTime))
}

interface DateTimeParts {
  year: string
  month: string
  day: string
  hour: string
  minute: string
}

function dateTimeParts(isoDateTime: string, timeZone: string): DateTimeParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(isoDateTime))
  const values = new Map(parts.map((part) => [part.type, part.value]))

  return {
    year: values.get('year') ?? '',
    month: values.get('month') ?? '',
    day: values.get('day') ?? '',
    hour: values.get('hour') ?? '',
    minute: values.get('minute') ?? '',
  }
}

/** Форматирует дату ISO-времени в таймзоне расписания: `YYYY-MM-DD`. */
export function formatDateInTimeZone(isoDateTime: string, timeZone: string): string {
  const { year, month, day } = dateTimeParts(isoDateTime, timeZone)
  return `${year}-${month}-${day}`
}

/** Форматирует диапазон Слота в таймзоне расписания: `09:00–09:30`. */
export function formatSlotRange(startsAt: string, endsAt: string, timeZone: string): string {
  return `${formatTime(startsAt, timeZone)}–${formatTime(endsAt, timeZone)}`
}

/** Форматирует старт Слота в таймзоне расписания: `YYYY-MM-DD-HH:mm`. */
export function formatSlotDateTime(isoDateTime: string, timeZone: string): string {
  const { year, month, day, hour, minute } = dateTimeParts(isoDateTime, timeZone)
  return `${year}-${month}-${day}-${hour}:${minute}`
}

/** Форматирует дату создания Записи в таймзоне расписания: `DD.MM.YYYY, HH:mm`. */
export function formatCreatedAt(isoDateTime: string, timeZone: string): string {
  const { year, month, day, hour, minute } = dateTimeParts(isoDateTime, timeZone)
  return `${day}.${month}.${year}, ${hour}:${minute}`
}
