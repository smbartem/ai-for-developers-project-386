import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import type { Booking } from '../../../types/api-types'
import {
  BookingFlowContext,
  EMPTY_BOOKING_DRAFT,
  type BookingFlowDraft,
  type BookingFlowValue,
} from '../lib/bookingFlow'

/** Держит состояние потока записи общим для /booking, /booking/confirm и /booking/success. */
export function BookingFlowLayout() {
  const [draft, setDraft] = useState<BookingFlowDraft>(EMPTY_BOOKING_DRAFT)
  const [booking, setBooking] = useState<Booking | null>(null)

  const value = useMemo<BookingFlowValue>(
    () => ({
      draft,
      booking,
      updateDraft(patch) {
        setDraft((current) => ({ ...current, ...patch }))
      },
      setBooking(next) {
        setBooking(next)
      },
      reset() {
        setDraft(EMPTY_BOOKING_DRAFT)
        setBooking(null)
      },
    }),
    [draft, booking],
  )

  return (
    <BookingFlowContext.Provider value={value}>
      <Outlet />
    </BookingFlowContext.Provider>
  )
}
