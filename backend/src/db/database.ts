import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const BUSY_TIMEOUT_MS = 5000

export function openDatabase(databasePath: string): DatabaseSync {
  const isMemory = databasePath === ':memory:'

  if (!isMemory) {
    mkdirSync(dirname(databasePath), { recursive: true })
  }

  const db = new DatabaseSync(databasePath, { timeout: BUSY_TIMEOUT_MS })

  try {
    applyPragmas(db, isMemory)
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }

  return db
}

function applyPragmas(db: DatabaseSync, isMemory: boolean): void {
  const journalMode = db.prepare('PRAGMA journal_mode = WAL').get()?.journal_mode

  if (!isMemory && journalMode !== 'wal') {
    throw new Error(`Не удалось включить WAL для файла базы данных: ${String(journalMode)}`)
  }

  db.exec('PRAGMA synchronous = FULL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`)
}
