import { useEffect, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useBookingFlow } from '../lib/bookingFlow'
import { ROUTES } from '../routes'
import styles from './BookingSuccessPage.module.css'

export function BookingSuccessPage() {
  const navigate = useNavigate()
  const { booking, reset } = useBookingFlow()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  if (booking === null) {
    return <Navigate to={ROUTES.booking} replace />
  }

  function startOver() {
    reset()
    navigate(ROUTES.booking)
  }

  return (
    <section className={styles.success} aria-labelledby="success-title">
      <h1 id="success-title" ref={headingRef} className={styles.title} tabIndex={-1}>
        Запись подтверждена. До встречи!
      </h1>
      <button type="button" className={styles.button} onClick={startOver}>
        Записаться ещё
      </button>
    </section>
  )
}
