import type { FastifyPluginAsync } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'

import type { components } from '../../../types/api.js'
import { getBookingWindow } from '../domain/booking-window.js'
import { getDaySlots } from '../domain/slot-grid.js'
import { MOSCOW_TIME_ZONE } from '../domain/time.js'
import { errorResponseSchema, slotsResponseSchema } from '../schemas.js'

type SlotsResponse = components['schemas']['SlotsResponse']
type SlotDay = components['schemas']['SlotDay']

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

export const slotsRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/slots',
    {
      schema: {
        response: {
          200: slotsResponseSchema,
          500: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
    },
    async (): Promise<SlotsResponse> => {
      const takenStarts = readTakenStarts(app.db)

      return {
        timezone: MOSCOW_TIME_ZONE,
        days: getBookingWindow(app.now()).map((day) => buildDay(day, takenStarts)),
      }
    },
  )
}
