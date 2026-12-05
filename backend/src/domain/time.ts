import { OWNER_PROFILE } from '../config.js'

export const MOSCOW_TIME_ZONE = OWNER_PROFILE.timezone

const moscowDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: MOSCOW_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const moscowDateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: MOSCOW_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const value = parts.find((item) => item.type === type)?.value
  if (value === undefined) {
    throw new Error(`Не удалось определить часть даты: ${type}`)
  }
  return value
}

interface DayParts {
  year: number
  month: number
  dayOfMonth: number
}

function parseDay(day: string): DayParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const year = match?.[1]
  const month = match?.[2]
  const dayOfMonth = match?.[3]
  if (year === undefined || month === undefined || dayOfMonth === undefined) {
    throw new Error(`Ожидалась дата в формате YYYY-MM-DD, получено: ${day}`)
  }
  return {
    year: Number(year),
    month: Number(month),
    dayOfMonth: Number(dayOfMonth),
  }
}

function formatDay({ year, month, dayOfMonth }: DayParts): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`
}

function moscowOffsetMs(instantMs: number): number {
  const parts = moscowDateTimeFormatter.formatToParts(instantMs)
  const wallClockMs = Date.UTC(
    Number(part(parts, 'year')),
    Number(part(parts, 'month')) - 1,
    Number(part(parts, 'day')),
    Number(part(parts, 'hour')),
    Number(part(parts, 'minute')),
    Number(part(parts, 'second')),
  )
  return wallClockMs - Math.floor(instantMs / 1000) * 1000
}

export function toMoscowDay(instantMs: number): string {
  const parts = moscowDateFormatter.formatToParts(instantMs)
  return `${part(parts, 'year')}-${part(parts, 'month')}-${part(parts, 'day')}`
}

export function moscowTimeToInstant(day: string, hours: number, minutes: number): number {
  const dayParts = parseDay(day)
  const wallClockMs = Date.UTC(
    dayParts.year,
    dayParts.month - 1,
    dayParts.dayOfMonth,
    hours,
    minutes,
  )
  const firstGuess = wallClockMs - moscowOffsetMs(wallClockMs)
  return wallClockMs - moscowOffsetMs(firstGuess)
}

export function startOfMoscowDay(day: string): number {
  return moscowTimeToInstant(day, 0, 0)
}

export function addDaysToDay(day: string, days: number): string {
  const { year, month, dayOfMonth } = parseDay(day)
  const shifted = new Date(Date.UTC(year, month - 1, dayOfMonth + days))
  return formatDay({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    dayOfMonth: shifted.getUTCDate(),
  })
}
