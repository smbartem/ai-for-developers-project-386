/** `09:30` в таймзоне расписания — через тот же Intl, что и на фронтенде. */
function formatTime(isoDateTime: string, timeZone: string): string {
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
