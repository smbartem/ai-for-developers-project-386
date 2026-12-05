import { useNavigate } from 'react-router'
import type { components } from '../../../types/api.js'
import { formatDayMonthRu, formatSlotRange } from '../lib/date'
import { countAvailableSlots } from '../lib/slots'
import { formatTimezoneLabel } from '../lib/timezone'
import styles from './SlotsPanel.module.css'

type Slot = components['schemas']['Slot']

interface SlotsPanelProps {
  date: string
  slots: readonly Slot[]
  timezone: string
  selectedStartsAt: string | null
  onSelectSlot: (startsAt: string) => void
}

export function SlotsPanel({
  date,
  slots,
  timezone,
  selectedStartsAt,
  onSelectSlot,
}: SlotsPanelProps) {
  const navigate = useNavigate()
  const orderedSlots = [...slots].sort((left, right) => left.startsAt.localeCompare(right.startsAt))
  const freeSlots = countAvailableSlots({ date, slots: orderedSlots })
  const selectedSlot = orderedSlots.find((slot) => slot.startsAt === selectedStartsAt)
  const announcement =
    selectedSlot === undefined
      ? ''
      : `Выбрано ${formatSlotRange(selectedSlot.startsAt, selectedSlot.endsAt, timezone)}`

  function goToConfirm() {
    if (selectedStartsAt === null) {
      return
    }

    navigate(`/booking/confirm?date=${date}&startsAt=${selectedStartsAt}`)
  }

  return (
    <div className={styles.panel}>
      <p className={styles.timezone}>Время — {formatTimezoneLabel(timezone)}</p>

      {freeSlots === 0 ? (
        <p className={styles.emptyDay}>На этот день нет свободных слотов</p>
      ) : null}

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Слоты на {formatDayMonthRu(date)}</legend>
        <div className={styles.list}>
          {orderedSlots.map((slot) => {
            const range = formatSlotRange(slot.startsAt, slot.endsAt, timezone)
            const isTaken = slot.status === 'taken'
            const isSelected = slot.startsAt === selectedStartsAt

            return (
              <label
                key={slot.startsAt}
                className={[
                  styles.option,
                  isSelected ? styles.optionSelected : '',
                  isTaken ? styles.optionDisabled : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  className={styles.input}
                  type="radio"
                  name="slot"
                  value={slot.startsAt}
                  checked={isSelected}
                  disabled={isTaken}
                  aria-label={`${range}, ${isTaken ? 'занято' : 'свободно'}`}
                  onChange={() => onSelectSlot(slot.startsAt)}
                />
                <span className={styles.content}>
                  <span className={styles.range}>{range}</span>
                  <span className={isTaken ? styles.taken : styles.free}>
                    {isTaken ? 'Занято' : 'Свободно'}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <p className={styles.visuallyHidden} aria-live="polite">
        {announcement}
      </p>

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.continueButton}
          disabled={selectedStartsAt === null}
          onClick={goToConfirm}
        >
          Продолжить
        </button>
      </div>
    </div>
  )
}
