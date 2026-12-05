import { useState } from 'react'
import type { components } from '../../../types/api.js'
import {
  MONTHS_NOMINATIVE,
  WEEKDAY_HEADERS,
  buildMonthWeeks,
  dayAriaLabel,
  dayNumber,
  isDateInMonth,
  monthOfDate,
  shiftMonth,
  todayInTimeZone,
  type CalendarMonth,
} from '../lib/calendar'
import styles from './BookingCalendar.module.css'

type SlotDay = components['schemas']['SlotDay']

interface BookingCalendarProps {
  days: readonly SlotDay[]
  timezone: string
  selectedDate: string
  onSelectDate: (date: string) => void
}

function countAvailableSlots(day: SlotDay): number {
  return day.slots.filter((slot) => slot.status === 'available').length
}

function monthHasWindowDays(days: readonly SlotDay[], month: CalendarMonth): boolean {
  return days.some((day) => isDateInMonth(day.date, month))
}

export function BookingCalendar({
  days,
  timezone,
  selectedDate,
  onSelectDate,
}: BookingCalendarProps) {
  // Месяц запоминается вместе с датой, от которой он показан: смена выбранной
  // даты переводит календарь на её месяц, а стрелки листают без сброса выбора.
  const [navigation, setNavigation] = useState(() => ({
    selectedDate,
    month: monthOfDate(selectedDate),
  }))
  const visibleMonth =
    navigation.selectedDate === selectedDate ? navigation.month : monthOfDate(selectedDate)
  const today = todayInTimeZone(new Date(), timezone)

  function showMonth(month: CalendarMonth) {
    setNavigation({ selectedDate, month })
  }

  const dayByDate = new Map(days.map((day) => [day.date, day]))
  const weeks = buildMonthWeeks(visibleMonth)
  const previousMonth = shiftMonth(visibleMonth, -1)
  const nextMonth = shiftMonth(visibleMonth, 1)
  const hasPreviousMonth = monthHasWindowDays(days, previousMonth)
  const hasNextMonth = monthHasWindowDays(days, nextMonth)
  const monthTitle = `${MONTHS_NOMINATIVE[visibleMonth.month - 1] ?? ''} ${visibleMonth.year}`

  return (
    <table className={styles.calendar}>
      <caption className={styles.caption}>
        <button
          type="button"
          className={styles.arrow}
          aria-label="Предыдущий месяц"
          disabled={!hasPreviousMonth}
          onClick={() => showMonth(previousMonth)}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <span className={styles.monthTitle}>{monthTitle}</span>
        <button
          type="button"
          className={styles.arrow}
          aria-label="Следующий месяц"
          disabled={!hasNextMonth}
          onClick={() => showMonth(nextMonth)}
        >
          <span aria-hidden="true">›</span>
        </button>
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
          <tr key={week[0]}>
            {week.map((date) => {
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
