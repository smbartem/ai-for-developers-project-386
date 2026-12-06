import type { DatabaseSync } from 'node:sqlite'

const SQLITE_BUSY = 5

/**
 * Проверяет, что ошибка означает занятость базы, а не доменный конфликт.
 *
 * `node:sqlite` отдаёт расширенный `errcode`: 5 — `SQLITE_BUSY`, 517 —
 * `SQLITE_BUSY_SNAPSHOT`; младший байт у них общий. Дополнительно принимаем
 * `code` вида `SQLITE_BUSY*` на случай другой обёртки драйвера.
 */
export function isSqliteBusyError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const { code, errcode } = error as { code?: unknown; errcode?: unknown }

  if (typeof errcode === 'number' && (errcode & 0xff) === SQLITE_BUSY) {
    return true
  }

  return typeof code === 'string' && code.startsWith('SQLITE_BUSY')
}

/**
 * Выполняет работу в транзакции `BEGIN IMMEDIATE`.
 *
 * Блокировка записи берётся до первого чтения, поэтому проверка и вставка видят
 * одно состояние базы. При любой ошибке изменения откатываются.
 */
export function runImmediateTransaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')

  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) {
      db.exec('ROLLBACK')
    }
    throw error
  }
}
