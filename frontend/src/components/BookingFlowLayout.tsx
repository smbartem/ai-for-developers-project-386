import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import type { components } from '../../../types/api.js'
import {
  BookingFlowContext,
  EMPTY_BOOKING_DRAFT,
  type BookingFlowDraft,
  type BookingFlowValue,
} from '../lib/bookingFlow'

type Booking = components['schemas']['Booking']

/** Держит состояние потока записи общим для /booking, /booking/confirm и /booking/success. */
export function BookingFlowLayout() {
  const [draft, setDraft] = useState<BookingFlowDraft>(EMPTY_BOOKING_DRAFT)
  const [booking, setBooking] = useState<Booking | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const value = useMemo<BookingFlowValue>(
    () => ({
      draft,
      booking,
      notice,
      updateDraft(patch) {
        setDraft((current) => ({ ...current, ...patch }))
      },
      setBooking(next) {
        setBooking(next)
      },
      setNotice(message) {
        setNotice(message)
      },
      clearNotice() {
        setNotice(null)
      },
      reset() {
        setDraft(EMPTY_BOOKING_DRAFT)
        setBooking(null)
        setNotice(null)
      },
    }),
    [draft, booking, notice],
  )

  return (
    <BookingFlowContext.Provider value={value}>
      <Outlet />
    </BookingFlowContext.Provider>
  )
}
