/** Таймзона по умолчанию, пока API не ответил своей. */
export const DEFAULT_TIME_ZONE = 'Europe/Moscow'

const TIMEZONE_LABELS: Record<string, string> = {
  [DEFAULT_TIME_ZONE]: 'Москва (UTC+3)',
}

/** Человекочитаемая подпись таймзоны; неизвестную IANA-зону показывает как есть. */
export function formatTimezoneLabel(timeZone: string): string {
  return TIMEZONE_LABELS[timeZone] ?? timeZone
}
