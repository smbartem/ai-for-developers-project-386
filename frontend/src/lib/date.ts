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
