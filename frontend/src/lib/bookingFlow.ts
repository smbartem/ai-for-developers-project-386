import { createContext, useContext } from 'react'
import type { components } from '../../../types/api.js'

type Booking = components['schemas']['Booking']

export interface BookingFlowDraft {
  guestName: string
  guestEmail: string
}

export interface BookingFlowValue {
  /** Черновик имени и email; переживает переходы между шагами. */
  draft: BookingFlowDraft
  /** Успешная Запись; экран успеха рендерится только из неё. */
  booking: Booking | null
  /** Сообщение после конфликта; показывается баннером на /booking. */
  notice: string | null
  updateDraft: (patch: Partial<BookingFlowDraft>) => void
  setBooking: (booking: Booking) => void
  setNotice: (message: string) => void
  clearNotice: () => void
  reset: () => void
}

export const EMPTY_BOOKING_DRAFT: BookingFlowDraft = { guestName: '', guestEmail: '' }

export const BookingFlowContext = createContext<BookingFlowValue | null>(null)

export function useBookingFlow(): BookingFlowValue {
  const value = useContext(BookingFlowContext)

  if (value === null) {
    throw new Error('useBookingFlow используется вне BookingFlowLayout')
  }

  return value
}
