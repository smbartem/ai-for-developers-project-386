import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { components } from '../../../types/api.js'
import { createBooking, getSlots } from '../api/client'
import { ApiError } from '../api/errors'
import { useBookingFlow } from '../lib/bookingFlow'
import {
  validateGuestDraft,
  validateGuestEmail,
  validateGuestName,
  type GuestErrors,
} from '../lib/bookingValidation'
import { formatDateRu, formatSlotRange } from '../lib/date'
import { ROUTES } from '../routes'
import styles from './BookingConfirmPage.module.css'

type Slot = components['schemas']['Slot']
type SlotDay = components['schemas']['SlotDay']
type SlotsResponse = components['schemas']['SlotsResponse']

type ScheduleState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: SlotsResponse }

const LOAD_ERROR_MESSAGE =
  'Не удалось загрузить расписание. Проверьте соединение и попробуйте ещё раз.'
const SEND_ERROR_MESSAGE = 'Не удалось отправить. Попробуйте ещё раз.'

function findDay(data: SlotsResponse, date: string): SlotDay | undefined {
  return data.days.find((day) => day.date === date)
}

function findAvailableSlot(day: SlotDay | undefined, startsAt: string): Slot | undefined {
  return day?.slots.find((slot) => slot.startsAt === startsAt && slot.status === 'available')
}

export function BookingConfirmPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { draft, updateDraft, setBooking, setNotice } = useBookingFlow()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const formNoticeRef = useRef<HTMLDivElement>(null)
  const [schedule, setSchedule] = useState<ScheduleState>({ status: 'loading' })
  const [requestVersion, setRequestVersion] = useState(0)
  const [errors, setErrors] = useState<GuestErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [formNotice, setFormNotice] = useState<string | null>(null)
  const slotsRequest = useRef<{ version: number; promise: Promise<SlotsResponse> } | null>(null)

  const date = searchParams.get('date')
  const startsAt = searchParams.get('startsAt')

  useEffect(() => {
    let isActive = true

    if (slotsRequest.current?.version !== requestVersion) {
      slotsRequest.current = { version: requestVersion, promise: getSlots() }
    }

    slotsRequest.current.promise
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
  }, [requestVersion])

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    if (formNotice !== null && errors.guestName === undefined && errors.guestEmail === undefined) {
      formNoticeRef.current?.focus()
    }
  }, [formNotice, errors])

  useEffect(() => {
    if (schedule.status !== 'ready') {
      return
    }

    if (date === null) {
      navigate(ROUTES.booking, { replace: true })
      return
    }

    const day = findDay(schedule.data, date)
    if (day === undefined) {
      navigate(`${ROUTES.booking}?date=${date}`, { replace: true })
      return
    }

    if (startsAt === null) {
      navigate(`${ROUTES.booking}?date=${date}`, { replace: true })
      return
    }

    if (findAvailableSlot(day, startsAt) === undefined) {
      navigate(`${ROUTES.booking}?date=${date}&startsAt=${startsAt}`, { replace: true })
    }
  }, [schedule, date, startsAt, navigate])

  const readyView = (() => {
    if (schedule.status !== 'ready' || date === null || startsAt === null) {
      return null
    }

    const day = findDay(schedule.data, date)
    const slot = findAvailableSlot(day, startsAt)

    return day === undefined || slot === undefined ? null : { data: schedule.data, date, slot }
  })()

  function retry() {
    setSchedule({ status: 'loading' })
    setRequestVersion((version) => version + 1)
  }

  function validateField(field: keyof GuestErrors) {
    const message =
      field === 'guestName'
        ? validateGuestName(draft.guestName)
        : validateGuestEmail(draft.guestEmail)

    setErrors((current) => {
      const next = { ...current }

      if (message === undefined) {
        delete next[field]
      } else {
        next[field] = message
      }

      return next
    })
  }

  function changeName(guestName: string) {
    updateDraft({ guestName })
    setFormNotice(null)
    setErrors((current) => ({ ...current, guestName: undefined }))
  }

  function changeEmail(guestEmail: string) {
    updateDraft({ guestEmail })
    setFormNotice(null)
    setErrors((current) => ({ ...current, guestEmail: undefined }))
  }

  function focusFirstInvalid(nextErrors: GuestErrors): boolean {
    if (nextErrors.guestName !== undefined) {
      nameRef.current?.focus()
      return true
    }

    if (nextErrors.guestEmail !== undefined) {
      emailRef.current?.focus()
      return true
    }

    return false
  }

  function sendBooking(bookingDate: string, slotStartsAt: string) {
    const guestName = draft.guestName.trim()
    const guestEmail = draft.guestEmail.trim()

    setSubmitError(null)
    setFormNotice(null)
    setIsSubmitting(true)

    createBooking({ startsAt: slotStartsAt, guestName, guestEmail })
      .then((created) => {
        updateDraft({ guestName, guestEmail })
        setBooking(created)
        navigate(ROUTES.bookingSuccess)
      })
      .catch((error: unknown) => {
        setIsSubmitting(false)

        if (error instanceof ApiError) {
          if (error.status === 400 && error.details !== undefined) {
            const serverErrors: GuestErrors = {}
            const otherMessages: string[] = []

            for (const [field, message] of Object.entries(error.details)) {
              if (field === 'guestName') {
                serverErrors.guestName = message
              } else if (field === 'guestEmail') {
                serverErrors.guestEmail = message
              } else {
                otherMessages.push(message)
              }
            }

            setErrors(serverErrors)
            setFormNotice(otherMessages.length === 0 ? null : otherMessages.join(' '))
            focusFirstInvalid(serverErrors)
            return
          }

          if (error.status === 409 || error.status === 422) {
            setErrors({})
            setNotice(error.message)
            navigate(`${ROUTES.booking}?date=${bookingDate}`)
            return
          }
        }

        setSubmitError(SEND_ERROR_MESSAGE)
      })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting || readyView === null) {
      return
    }

    const nextErrors = validateGuestDraft(draft)
    setErrors(nextErrors)

    if (focusFirstInvalid(nextErrors)) {
      return
    }

    sendBooking(readyView.date, readyView.slot.startsAt)
  }

  function handleRetry() {
    if (isSubmitting || readyView === null) {
      return
    }

    sendBooking(readyView.date, readyView.slot.startsAt)
  }

  return (
    <section
      className={styles.confirm}
      aria-labelledby="confirm-title"
      aria-busy={schedule.status === 'loading'}
    >
      <h1 id="confirm-title" ref={headingRef} className={styles.title} tabIndex={-1}>
        Подтверждение записи
      </h1>

      {schedule.status === 'error' ? (
        <div className={styles.errorCard} role="alert">
          <p className={styles.errorText}>{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className={styles.secondaryButton} onClick={retry}>
            Повторить
          </button>
        </div>
      ) : readyView !== null ? (
        <div className={styles.layout}>
          <section className={styles.summary} aria-labelledby="confirm-summary-title">
            <h2 id="confirm-summary-title" className={styles.summaryTitle}>
              Выбранное время
            </h2>
            <dl className={styles.summaryList}>
              <div className={styles.summaryRow}>
                <dt>Дата</dt>
                <dd>
                  <time dateTime={readyView.date}>{formatDateRu(readyView.date)}</time>
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Время</dt>
                <dd>
                  <time dateTime={readyView.slot.startsAt}>
                    {formatSlotRange(
                      readyView.slot.startsAt,
                      readyView.slot.endsAt,
                      readyView.data.timezone,
                    )}
                  </time>
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Длительность</dt>
                <dd>30 минут</dd>
              </div>
            </dl>
          </section>

          <form className={styles.form} noValidate onSubmit={handleSubmit}>
            {formNotice === null ? null : (
              <div ref={formNoticeRef} className={styles.alert} role="alert" tabIndex={-1}>
                <p className={styles.alertText}>{formNotice}</p>
              </div>
            )}

            {submitError === null ? null : (
              <div className={styles.alert} role="alert">
                <p className={styles.alertText}>{submitError}</p>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={handleRetry}
                  disabled={isSubmitting}
                >
                  Повторить
                </button>
              </div>
            )}

            <div className={styles.field}>
              <label className={styles.label} htmlFor="guest-name">
                Имя
              </label>
              <input
                id="guest-name"
                name="guestName"
                ref={nameRef}
                className={styles.input}
                type="text"
                autoComplete="name"
                value={draft.guestName}
                aria-invalid={errors.guestName !== undefined}
                aria-describedby={errors.guestName === undefined ? undefined : 'guest-name-error'}
                onChange={(event) => changeName(event.target.value)}
                onBlur={() => validateField('guestName')}
              />
              {errors.guestName === undefined ? null : (
                <p id="guest-name-error" className={styles.fieldError} role="alert">
                  {errors.guestName}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="guest-email">
                Email
              </label>
              <input
                id="guest-email"
                name="guestEmail"
                ref={emailRef}
                className={styles.input}
                type="email"
                autoComplete="email"
                value={draft.guestEmail}
                aria-invalid={errors.guestEmail !== undefined}
                aria-describedby={errors.guestEmail === undefined ? undefined : 'guest-email-error'}
                onChange={(event) => changeEmail(event.target.value)}
                onBlur={() => validateField('guestEmail')}
              />
              {errors.guestEmail === undefined ? null : (
                <p id="guest-email-error" className={styles.fieldError} role="alert">
                  {errors.guestEmail}
                </p>
              )}
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                  navigate(
                    `${ROUTES.booking}?date=${readyView.date}&startsAt=${readyView.slot.startsAt}`,
                  )
                }
              >
                Изменить
              </button>
              <button type="submit" className={styles.primaryButton} disabled={isSubmitting}>
                {isSubmitting ? 'Отправляем…' : 'Подтвердить запись'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <p className={styles.loading} role="status">
          Загружаем расписание
        </p>
      )}
    </section>
  )
}
