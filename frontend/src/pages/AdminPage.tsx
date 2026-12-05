import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { components } from '../../../types/api.js'
import { getBookings } from '../api/client'
import { BookingCard } from '../components/BookingCard'
import { BookingsSkeleton } from '../components/BookingsSkeleton'
import { formatTimezoneLabel } from '../lib/timezone'
import { ROUTES } from '../routes'
import styles from './AdminPage.module.css'

type Booking = components['schemas']['Booking']

type BookingsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: Booking[]; total: number; timezone: string }

const PAGE_SIZE = 50
const DEFAULT_TIME_ZONE = 'Europe/Moscow'
const LOAD_ERROR_MESSAGE = 'Не удалось загрузить записи. Проверьте соединение и попробуйте ещё раз.'
const LOAD_MORE_ERROR_MESSAGE = 'Не удалось загрузить ещё записи. Попробуйте ещё раз.'
const REFRESH_ERROR_MESSAGE = 'Не удалось обновить записи. Попробуйте ещё раз.'

type FocusTarget = 'refresh' | 'loadMore'

export function AdminPage() {
  const [bookings, setBookings] = useState<BookingsState>({ status: 'loading' })
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE)
  const [requestVersion, setRequestVersion] = useState(0)
  const [liveMessage, setLiveMessage] = useState('Загружаем записи')
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState(false)
  const [focusTick, setFocusTick] = useState(0)
  const loadMoreButtonRef = useRef<HTMLButtonElement>(null)
  const refreshButtonRef = useRef<HTMLButtonElement>(null)
  const focusTargetRef = useRef<FocusTarget | null>(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    const target = focusTargetRef.current

    if (target === 'refresh') {
      refreshButtonRef.current?.focus()
    }

    if (target === 'loadMore') {
      loadMoreButtonRef.current?.focus()
    }
  }, [focusTick])

  function requestFocus(target: FocusTarget) {
    focusTargetRef.current = target
    setFocusTick((tick) => tick + 1)
  }

  useEffect(() => {
    const requestId = ++requestIdRef.current

    getBookings({ limit: PAGE_SIZE, offset: 0 })
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setTimeZone(data.timezone)
        setBookings({
          status: 'ready',
          items: data.items,
          total: data.total,
          timezone: data.timezone,
        })
        setLiveMessage('Записи загружены')
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setBookings({ status: 'error' })
          setLiveMessage('')
        }
      })

    return () => {
      requestIdRef.current += 1
    }
  }, [requestVersion])

  function reload() {
    setBookings({ status: 'loading' })
    setLiveMessage('Загружаем записи')
    setRefreshError(false)
    setLoadMoreError(false)
    setRequestVersion((version) => version + 1)
  }

  function refresh() {
    if (bookings.status !== 'ready') {
      reload()
      return
    }

    const requestId = ++requestIdRef.current
    setRefreshing(true)
    setRefreshError(false)
    setLoadMoreError(false)
    setLoadingMore(false)

    getBookings({ limit: PAGE_SIZE, offset: 0 })
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setTimeZone(data.timezone)
        setBookings({
          status: 'ready',
          items: data.items,
          total: data.total,
          timezone: data.timezone,
        })
        setLiveMessage('Записи загружены')
        setRefreshing(false)
        requestFocus('refresh')
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setRefreshing(false)
        setRefreshError(true)
        requestFocus('refresh')
      })
  }

  function loadMore() {
    if (bookings.status !== 'ready' || loadingMore || refreshing) {
      return
    }

    const requestId = ++requestIdRef.current
    setLoadingMore(true)
    setLoadMoreError(false)

    getBookings({ limit: PAGE_SIZE, offset: bookings.items.length })
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setTimeZone(data.timezone)
        setBookings((current) =>
          current.status === 'ready'
            ? {
                status: 'ready',
                items: [...current.items, ...data.items],
                total: data.total,
                timezone: data.timezone,
              }
            : current,
        )
        setLiveMessage(`Загружено ещё ${data.items.length} записей`)
        setLoadingMore(false)
        requestFocus('loadMore')
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setLoadingMore(false)
          setLoadMoreError(true)
        }
      })
  }

  const isLoading = bookings.status === 'loading'

  return (
    <section className={styles.admin} aria-labelledby="admin-title" aria-busy={isLoading}>
      <div className={styles.top}>
        <div>
          <h1 id="admin-title" className={styles.title}>
            Предстоящие записи
          </h1>
          <p className={styles.timezone}>Время — {formatTimezoneLabel(timeZone)}</p>
        </div>
        <button
          ref={refreshButtonRef}
          type="button"
          className={styles.refresh}
          onClick={refresh}
          disabled={refreshing || isLoading}
        >
          {refreshing ? 'Обновляем…' : 'Обновить'}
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

      {bookings.status === 'ready' && refreshError ? (
        <div className={styles.banner} role="alert">
          <p className={styles.bannerText}>{REFRESH_ERROR_MESSAGE}</p>
          <button type="button" className={styles.stateAction} onClick={refresh}>
            Повторить
          </button>
        </div>
      ) : null}

      {bookings.status === 'ready' && bookings.items.length === 0 ? (
        <div className={styles.stateCard}>
          <p className={styles.stateText}>Пока нет предстоящих записей.</p>
          <Link className={styles.stateAction} to={ROUTES.booking}>
            Записаться
          </Link>
        </div>
      ) : null}

      {bookings.status === 'ready' && bookings.items.length > 0 ? (
        <ul className={styles.list}>
          {bookings.items.map((booking) => (
            <BookingCard key={booking.id} booking={booking} timeZone={bookings.timezone} />
          ))}
        </ul>
      ) : null}

      {bookings.status === 'ready' && bookings.items.length < bookings.total ? (
        <div className={styles.more}>
          <p className={styles.counter}>
            Показано {bookings.items.length} из {bookings.total}
          </p>
          <button
            ref={loadMoreButtonRef}
            type="button"
            className={styles.loadMore}
            onClick={loadMore}
          >
            Показать ещё
          </button>
          {loadMoreError ? (
            <div className={styles.inlineError} role="alert">
              <p className={styles.inlineErrorText}>{LOAD_MORE_ERROR_MESSAGE}</p>
              <button type="button" className={styles.loadMore} onClick={loadMore}>
                Повторить
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
