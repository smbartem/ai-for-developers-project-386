import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { BookingsResponse } from '../../../types/api-types'
import { getBookings } from '../api/client'
import { BookingCard } from '../components/BookingCard'
import { BookingsSkeleton } from '../components/BookingsSkeleton'
import { formatTimezoneLabel } from '../lib/timezone'
import { ROUTES } from '../routes'
import styles from './AdminPage.module.css'

type BookingsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: BookingsResponse }

const PAGE_SIZE = 50
const DEFAULT_TIME_ZONE = 'Europe/Moscow'
const LOAD_ERROR_MESSAGE = 'Не удалось загрузить записи. Проверьте соединение и попробуйте ещё раз.'

export function AdminPage() {
  const [bookings, setBookings] = useState<BookingsState>({ status: 'loading' })
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE)
  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true

    getBookings({ limit: PAGE_SIZE, offset: 0 })
      .then((data) => {
        if (!isCurrent) {
          return
        }

        setTimeZone(data.timezone)
        setBookings({ status: 'ready', data })
      })
      .catch(() => {
        if (isCurrent) {
          setBookings({ status: 'error' })
        }
      })

    return () => {
      isCurrent = false
    }
  }, [requestVersion])

  function reload() {
    setBookings({ status: 'loading' })
    setRequestVersion((version) => version + 1)
  }

  const isLoading = bookings.status === 'loading'
  const liveMessage = isLoading
    ? 'Загружаем записи'
    : bookings.status === 'ready'
      ? 'Записи загружены'
      : ''

  return (
    <section className={styles.admin} aria-labelledby="admin-title" aria-busy={isLoading}>
      <div className={styles.top}>
        <div>
          <h1 id="admin-title" className={styles.title}>
            Предстоящие записи
          </h1>
          <p className={styles.timezone}>Время — {formatTimezoneLabel(timeZone)}</p>
        </div>
        <button type="button" className={styles.refresh} onClick={reload}>
          Обновить
        </button>
      </div>

      <p className={styles.visuallyHidden} role="status" aria-live="polite">
        {liveMessage}
      </p>

      {bookings.status === 'loading' ? <BookingsSkeleton /> : null}

      {bookings.status === 'error' ? (
        <div className={styles.stateCard} role="alert">
          <p className={styles.stateText}>{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className={styles.stateAction} onClick={reload}>
            Повторить
          </button>
        </div>
      ) : null}

      {bookings.status === 'ready' && bookings.data.items.length === 0 ? (
        <div className={styles.stateCard}>
          <p className={styles.stateText}>Пока нет предстоящих записей.</p>
          <Link className={styles.stateAction} to={ROUTES.booking}>
            Записаться
          </Link>
        </div>
      ) : null}

      {bookings.status === 'ready' && bookings.data.items.length > 0 ? (
        <ul className={styles.list}>
          {bookings.data.items.map((booking) => (
            <BookingCard key={booking.id} booking={booking} timeZone={bookings.data.timezone} />
          ))}
        </ul>
      ) : null}
    </section>
  )
}
