import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

/** Временная база прогона: тот же путь получает API через `DATABASE_PATH`. */
export const DATABASE_PATH = fileURLToPath(new URL('../.tmp/booking.sqlite', import.meta.url))

/**
 * Очищает таблицу Записей вторым соединением SQLite.
 *
 * Схема — единственное, что тест знает о базе: у API нет удаления Записей,
 * а перезапускать сервер перед каждым тестом слишком дорого.
 */
export function resetBookings(): void {
  const db = new DatabaseSync(DATABASE_PATH, { timeout: 5_000 })

  try {
    db.exec('PRAGMA busy_timeout = 5000')
    db.exec('DELETE FROM bookings')
  } finally {
    db.close()
  }
}
