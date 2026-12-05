import type { Booking } from '../../../types/api-types'
import { formatCreatedAt, formatSlotDateTime } from '../lib/date'
import styles from './BookingCard.module.css'

interface BookingCardProps {
  booking: Booking
  timeZone: string
}

export function BookingCard({ booking, timeZone }: BookingCardProps) {
  return (
    <li className={styles.card}>
      <h2 className={styles.name}>{booking.guestName}</h2>
      <p className={styles.email}>{booking.guestEmail}</p>
      <p className={styles.meta}>
        Слот:{' '}
        <time dateTime={booking.startsAt}>{formatSlotDateTime(booking.startsAt, timeZone)}</time>
      </p>
      <p className={styles.meta}>
        Создано:{' '}
        <time dateTime={booking.createdAt}>{formatCreatedAt(booking.createdAt, timeZone)}</time>
      </p>
    </li>
  )
}
