import type { components } from '../../../types/api.js'
import {
  WEEKDAY_HEADERS,
  buildWeekRows,
  dayAriaLabel,
  dayNumber,
  todayInTimeZone,
} from '../lib/calendar'
import { formatDateRangeRu } from '../lib/date'
import { countAvailableSlots } from '../lib/slots'
import styles from './BookingCalendar.module.css'

type SlotDay = components['schemas']['SlotDay']

interface BookingCalendarProps {
  days: readonly SlotDay[]
  timezone: string
  selectedDate: string
  onSelectDate: (date: string) => void
}

export function BookingCalendar({
  days,
  timezone,
  selectedDate,
  onSelectDate,
}: BookingCalendarProps) {
  const today = todayInTimeZone(new Date(), timezone)

  const firstDate = days[0]?.date
  const lastDate = days[days.length - 1]?.date
  const rangeLabel =
    firstDate === undefined || lastDate === undefined ? '' : formatDateRangeRu(firstDate, lastDate)

  const dayByDate = new Map(days.map((day) => [day.date, day]))
  const weeks = buildWeekRows(days.map((day) => day.date))

  return (
    <table className={styles.calendar}>
      <caption className={styles.caption}>
        <div className={styles.captionInner}>
          <span className={styles.range}>{rangeLabel}</span>{' '}
          <span className={styles.hint}>Записаться можно с завтрашнего дня</span>
        </div>
      </caption>
      <thead>
        <tr>
          {WEEKDAY_HEADERS.map((weekday) => (
            <th key={weekday} scope="col" className={styles.weekday}>
              {weekday}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week.find((date) => date !== null) ?? 'blank'}>
            {week.map((date, index) => {
              if (date === null) {
                return <td key={`blank-${index}`} className={styles.blank} aria-hidden="true" />
              }

              const day = dayByDate.get(date)
              const isToday = date === today
              const isAvailable = day !== undefined && !isToday
              const freeSlots = isAvailable ? countAvailableSlots(day) : null

              return (
                <td key={date} className={styles.cell}>
                  <button
                    type="button"
                    className={styles.day}
                    aria-label={dayAriaLabel(date, freeSlots, isToday)}
                    aria-pressed={isAvailable ? date === selectedDate : undefined}
                    aria-current={isToday ? 'date' : undefined}
                    disabled={!isAvailable}
                    onClick={() => onSelectDate(date)}
                  >
                    <span className={styles.dayNumber}>{dayNumber(date)}</span>
                    {isToday ? <span className={styles.today}>сегодня</span> : null}
                    {freeSlots === null ? null : (
                      <span className={styles.slotCount}>{freeSlots} сл.</span>
                    )}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
