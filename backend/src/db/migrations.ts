import type { DatabaseSync } from 'node:sqlite'

export interface Migration {
  readonly version: number
  readonly up: (db: DatabaseSync) => void
}

export const migrations: readonly Migration[] = [
  {
    version: 1,
    up(db) {
      db.exec(`
        CREATE TABLE bookings (
          id          TEXT NOT NULL PRIMARY KEY,
          starts_at   INTEGER NOT NULL UNIQUE CHECK (starts_at > 0),
          guest_name  TEXT NOT NULL CHECK (length(guest_name) BETWEEN 1 AND 100),
          guest_email TEXT NOT NULL CHECK (length(guest_email) BETWEEN 3 AND 254),
          created_at  INTEGER NOT NULL CHECK (created_at > 0)
        ) STRICT;
      `)
    },
  },
]

export function migrate(
  db: DatabaseSync,
  migrationList: readonly Migration[] = migrations,
): number {
  assertValidMigrations(migrationList)

  let currentVersion = readUserVersion(db)

  for (const migration of migrationList) {
    if (migration.version <= currentVersion) {
      continue
    }

    db.exec('BEGIN IMMEDIATE')

    try {
      migration.up(db)
      db.exec(`PRAGMA user_version = ${migration.version}`)
      db.exec('COMMIT')
      currentVersion = migration.version
    } catch (error) {
      if (db.isTransaction) {
        db.exec('ROLLBACK')
      }
      throw error
    }
  }

  return readUserVersion(db)
}

function assertValidMigrations(migrationList: readonly Migration[]): void {
  let previousVersion = 0

  for (const migration of migrationList) {
    if (!Number.isSafeInteger(migration.version) || migration.version < 1) {
      throw new Error(`Некорректная версия миграции: ${String(migration.version)}`)
    }

    if (migration.version <= previousVersion) {
      throw new Error('Миграции должны идти по возрастанию версий без повторов')
    }

    previousVersion = migration.version
  }
}

function readUserVersion(db: DatabaseSync): number {
  const version = db.prepare('PRAGMA user_version').get()?.user_version

  return typeof version === 'number' ? version : 0
}
