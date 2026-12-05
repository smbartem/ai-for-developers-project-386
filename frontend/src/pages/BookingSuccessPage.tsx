import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import type { components } from '../../../types/api.js'
import { getSlots } from '../api/client'
import { useBookingFlow } from '../lib/bookingFlow'
import { formatDateInTimeZone, formatDateRu, formatSlotRange } from '../lib/date'
import { countAvailableSlots } from '../lib/slots'
import { DEFAULT_TIME_ZONE } from '../lib/timezone'
import { ROUTES } from '../routes'
import styles from './BookingSuccessPage.module.css'

type SlotsResponse = components['schemas']['SlotsResponse']

type ScheduleState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: SlotsResponse }

export function BookingSuccessPage() {
  const navigate = useNavigate()
  const { booking, reset } = useBookingFlow()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [schedule, setSchedule] = useState<ScheduleState>({ status: 'loading' })

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    if (booking === null) {
      return
    }

    let isActive = true

    getSlots()
      .then((data) => {
        if (isActive) {
          setSchedule({ status: 'ready', data })
        }
      })
      .catch(() => {
        if (isActive) {
          setSchedule({ status: 'error' })
        }
      })

    return () => {
      isActive = false
    }
  }, [booking])

  if (booking === null) {
    return <Navigate to={ROUTES.booking} replace />
  }

  function startOver() {
    reset()
    navigate(ROUTES.booking)
  }

  const timeZone = schedule.status === 'ready' ? schedule.data.timezone : DEFAULT_TIME_ZONE
  const date = formatDateInTimeZone(booking.startsAt, timeZone)
  const day =
    schedule.status === 'ready'
      ? schedule.data.days.find((scheduleDay) => scheduleDay.date === date)
      : undefined
  const freeCount = day === undefined ? null : countAvailableSlots(day)

  return (
    <section className={styles.success} aria-labelledby="success-title">
      <h1 id="success-title" ref={headingRef} className={styles.title} tabIndex={-1}>
        Запись подтверждена. До встречи!
      </h1>

      <section className={styles.info} aria-labelledby="success-info-title">
        <h2 id="success-info-title" className={styles.infoTitle}>
          Информация
        </h2>
        <p className={styles.infoLine}>
          Дата: <time dateTime={date}>{formatDateRu(date)}</time>
        </p>
        <p className={styles.infoLine}>
          Время:{' '}
          <time dateTime={booking.startsAt}>
            {formatSlotRange(booking.startsAt, booking.endsAt, timeZone)}
          </time>
        </p>
        <p className={styles.infoLine}>Свободно {freeCount ?? '—'}</p>
        <p className={styles.infoLine}>
          Длительность: <span>30 минут</span>
        </p>
      </section>

      <button type="button" className={styles.button} onClick={startOver}>
        Записаться ещё
      </button>
    </section>
  )
}
