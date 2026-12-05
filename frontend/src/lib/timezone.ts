const TIMEZONE_LABELS: Record<string, string> = {
  'Europe/Moscow': 'Москва (UTC+3)',
}

/** Человекочитаемая подпись таймзоны; неизвестную IANA-зону показывает как есть. */
export function formatTimezoneLabel(timeZone: string): string {
  return TIMEZONE_LABELS[timeZone] ?? timeZone
}
