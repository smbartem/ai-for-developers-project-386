import { DatabaseSync } from 'node:sqlite'
import { DATABASE_PATH } from './env'

/**
 * Очищает таблицу Записей вторым соединением SQLite.
 *
 * Схема — единственное, что тест знает о базе: у API нет удаления Записей,
 * а перезапускать сервер перед каждым тестом слишком дорого.
 */
export function resetBookings(): void {
  const db = new DatabaseSync(DATABASE_PATH, { timeout: 5_000 })

  try {
    db.exec('DELETE FROM bookings')
  } finally {
    db.close()
  }
}
