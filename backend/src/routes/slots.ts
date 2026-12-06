import type { DatabaseSync } from 'node:sqlite'

import type { components } from '../../../types/api.js'
import { getBookingWindow } from '../domain/booking-window.js'
import { getDaySlots } from '../domain/slot-grid.js'
import { MOSCOW_TIME_ZONE } from '../domain/time.js'
import type { RouteHandlers } from '../route-handlers.js'

type SlotDay = components['schemas']['SlotDay']

export interface SlotRoutesDependencies {
  readonly db: DatabaseSync
  readonly now: () => number
}

function toIsoString(instantMs: number): string {
  return new Date(instantMs).toISOString()
}

function readTakenStarts(db: DatabaseSync): Set<number> {
  const rows = db.prepare('SELECT starts_at FROM bookings').all()
  return new Set(rows.map((row) => Number(row.starts_at)))
}

function buildDay(day: string, takenStarts: ReadonlySet<number>): SlotDay {
  return {
    date: day,
    slots: getDaySlots(day).map((slot) => ({
      startsAt: toIsoString(slot.startsAt),
      endsAt: toIsoString(slot.endsAt),
      status: takenStarts.has(slot.startsAt) ? 'taken' : 'available',
    })),
  }
}

export function createListSlotsHandler({
  db,
  now,
}: SlotRoutesDependencies): RouteHandlers['listSlots'] {
  return async () => {
    const takenStarts = readTakenStarts(db)

    return {
      timezone: MOSCOW_TIME_ZONE,
      days: getBookingWindow(now()).map((day) => buildDay(day, takenStarts)),
    }
  }
}
