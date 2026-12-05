import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { components } from '../../../types/api.js'
import { getSlots } from '../api/client'
import { BookingCalendar } from '../components/BookingCalendar'
import { ScheduleSkeleton } from '../components/ScheduleSkeleton'
import { SlotsPanel } from '../components/SlotsPanel'
import { useBookingFlow } from '../lib/bookingFlow'
import { formatDateRu, formatTime } from '../lib/date'
import styles from './BookingPage.module.css'

type SlotDay = components['schemas']['SlotDay']
type SlotsResponse = components['schemas']['SlotsResponse']

type ScheduleState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: SlotsResponse }

const LOAD_ERROR_MESSAGE =
  'Не удалось загрузить расписание. Проверьте соединение и попробуйте ещё раз.'
const SLOT_UNAVAILABLE_MESSAGE = 'Выбранное время недоступно, выберите другое.'

function countAvailableSlots(day: SlotDay | undefined): number {
  return day === undefined ? 0 : day.slots.filter((slot) => slot.status === 'available').length
}

function haveSameSearchParams(left: URLSearchParams, right: URLSearchParams): boolean {
  if (left.size !== right.size) {
    return false
  }

  for (const [key, value] of left) {
    if (right.get(key) !== value) {
      return false
    }
  }

  return true
}

export function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { notice, clearNotice } = useBookingFlow()
  const [schedule, setSchedule] = useState<ScheduleState>({ status: 'loading' })
  const [requestVersion, setRequestVersion] = useState(0)
  const handledRequestVersion = useRef<number | null>(null)
  const resolvedData = useRef<SlotsResponse | null>(null)
  const noticeRef = useRef<HTMLParagraphElement>(null)

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedStartsAt, setSelectedStartsAt] = useState<string | null>(null)
  const [dateNotice, setDateNotice] = useState<string | null>(null)
  const [slotNotice, setSlotNotice] = useState<string | null>(null)

  useEffect(() => {
    if (notice !== null) {
      noticeRef.current?.focus()
    }
  }, [notice])

  useEffect(() => {
    if (handledRequestVersion.current === requestVersion) {
      return
    }

    handledRequestVersion.current = requestVersion
    setSchedule({ status: 'loading' })

    getSlots()
      .then((data) => {
        setSchedule({ status: 'ready', data })
      })
      .catch(() => {
        setSchedule({ status: 'error' })
      })
  }, [requestVersion])

  useEffect(() => {
    if (schedule.status !== 'ready' || resolvedData.current === schedule.data) {
      return
    }

    resolvedData.current = schedule.data

    const firstDay = schedule.data.days[0]
    const requestedDate = searchParams.get('date')
    const requestedStartsAt = searchParams.get('startsAt')
    const requestedDay =
      requestedDate === null
        ? undefined
        : schedule.data.days.find((day) => day.date === requestedDate)
    const nextDate = requestedDay?.date ?? firstDay?.date ?? null

    setSelectedDate(nextDate)
    setDateNotice(
      requestedDay === undefined && nextDate !== null
        ? `Эта дата недоступна, открыт ${formatDateRu(nextDate)}`
        : null,
    )

    const nextDay =
      nextDate === null ? undefined : schedule.data.days.find((day) => day.date === nextDate)
    const requestedSlot =
      requestedStartsAt === null
        ? undefined
        : nextDay?.slots.find((slot) => slot.startsAt === requestedStartsAt)

    setSelectedStartsAt(requestedSlot?.status === 'available' ? requestedSlot.startsAt : null)
    setSlotNotice(
      requestedStartsAt !== null && requestedSlot?.status !== 'available'
        ? SLOT_UNAVAILABLE_MESSAGE
        : null,
    )

    const nextParams = new URLSearchParams()
    if (nextDate !== null) {
      nextParams.set('date', nextDate)
    }
    if (requestedSlot?.status === 'available') {
      nextParams.set('startsAt', requestedSlot.startsAt)
    }

    if (!haveSameSearchParams(nextParams, searchParams)) {
      setSearchParams(nextParams, { replace: true })
    }
  }, [schedule, searchParams, setSearchParams])

  const isLoading = schedule.status === 'loading'
  const selectedDay =
    schedule.status === 'ready' && selectedDate !== null
      ? schedule.data.days.find((day) => day.date === selectedDate)
      : undefined
  const liveMessage = isLoading
    ? 'Загружаем расписание'
    : schedule.status === 'ready'
      ? 'Расписание загружено'
      : ''
  const windowIsFullyBooked =
    schedule.status === 'ready' &&
    schedule.data.days.length > 0 &&
    schedule.data.days.every((day) => countAvailableSlots(day) === 0)

  function retry() {
    setRequestVersion((version) => version + 1)
  }

  function selectDate(date: string) {
    if (date === selectedDate) {
      return
    }

    setSelectedDate(date)
    setSelectedStartsAt(null)
    setSlotNotice(null)
    clearNotice()
    setSearchParams({ date }, { replace: true })
  }

  function selectSlot(startsAt: string) {
    if (selectedDate === null) {
      return
    }

    setSelectedStartsAt(startsAt)
    setSlotNotice(null)
    clearNotice()
    setSearchParams({ date: selectedDate, startsAt }, { replace: true })
  }

  return (
    <section className={styles.booking} aria-labelledby="booking-title" aria-busy={isLoading}>
      <h1 id="booking-title" className={styles.title}>
        Запись на звонок
      </h1>

      <p className={styles.visuallyHidden} role="status" aria-live="polite">
        {liveMessage}
      </p>

      {dateNotice === null ? null : <p className={styles.notice}>{dateNotice}</p>}

      {notice === null ? null : (
        <p ref={noticeRef} className={styles.alert} role="alert" tabIndex={-1}>
          {notice}
        </p>
      )}

      {slotNotice === null ? null : (
        <p className={styles.alert} role="alert" tabIndex={-1}>
          {slotNotice}
        </p>
      )}

      {windowIsFullyBooked ? (
        <p className={styles.windowNotice}>На ближайшие две недели свободных слотов нет</p>
      ) : null}

      {schedule.status === 'error' ? (
        <div className={styles.errorCard} role="alert">
          <p className={styles.errorText}>{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            Повторить
          </button>
        </div>
      ) : (
        <div className={styles.columns}>
          <section className={styles.column} aria-labelledby="booking-info-title">
            <h2 id="booking-info-title" className={styles.columnTitle}>
              Информация
            </h2>
            {isLoading ? (
              <p className={styles.placeholder} aria-hidden="true">
                —
              </p>
            ) : (
              <>
                <p className={styles.infoLine}>
                  Выбранная дата:{' '}
                  {selectedDate === null ? (
                    '—'
                  ) : (
                    <time dateTime={selectedDate}>{formatDateRu(selectedDate)}</time>
                  )}
                </p>
                <p className={styles.infoLine}>
                  Выбранное время:{' '}
                  {selectedStartsAt === null ? (
                    '—'
                  ) : (
                    <time dateTime={selectedStartsAt}>
                      {formatTime(
                        selectedStartsAt,
                        schedule.status === 'ready' ? schedule.data.timezone : 'Europe/Moscow',
                      )}
                    </time>
                  )}
                </p>
                <p className={styles.infoLine}>Свободно {countAvailableSlots(selectedDay)}</p>
                <p className={styles.infoLine}>
                  Длительность: <span>30 минут</span>
                </p>
              </>
            )}
          </section>

          <section className={styles.column} aria-labelledby="booking-calendar-title">
            <h2 id="booking-calendar-title" className={styles.columnTitle}>
              Календарь
            </h2>
            {isLoading ? (
              <ScheduleSkeleton kind="calendar" lines={7} />
            ) : schedule.status === 'ready' &&
              selectedDate !== null &&
              selectedDay !== undefined ? (
              <BookingCalendar
                days={schedule.data.days}
                timezone={schedule.data.timezone}
                selectedDate={selectedDate}
                onSelectDate={selectDate}
              />
            ) : (
              <p className={styles.placeholder}>Нет доступных дней.</p>
            )}
          </section>

          <section className={styles.column} aria-labelledby="booking-slots-title">
            <h2 id="booking-slots-title" className={styles.columnTitle}>
              Статус слотов
            </h2>
            {isLoading ? (
              <ScheduleSkeleton kind="slots" lines={8} />
            ) : schedule.status === 'ready' &&
              selectedDate !== null &&
              selectedDay !== undefined ? (
              <SlotsPanel
                date={selectedDate}
                slots={selectedDay.slots}
                timezone={schedule.data.timezone}
                selectedStartsAt={selectedStartsAt}
                onSelectSlot={selectSlot}
              />
            ) : (
              <p className={styles.placeholder}>Нет доступных дней.</p>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
