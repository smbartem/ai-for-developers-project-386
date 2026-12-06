import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'

const tempDirs: string[] = []
let db: DatabaseSync | undefined

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'booking-db-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  if (db?.isOpen) {
    db.close()
  }
  db = undefined

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Открытие базы данных', () => {
  it('применяет WAL, synchronous=FULL, foreign_keys и busy_timeout до миграций', () => {
    db = openDatabase(join(createTempDir(), 'booking.sqlite'))

    expect(db.prepare('PRAGMA journal_mode').get()?.journal_mode).toBe('wal')
    expect(db.prepare('PRAGMA synchronous').get()?.synchronous).toBe(2)
    expect(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys).toBe(1)
    expect(db.prepare('PRAGMA busy_timeout').get()?.timeout).toBe(5000)
  })

  it('создаёт каталог для файла базы данных', () => {
    const databasePath = join(createTempDir(), 'nested', 'deep', 'booking.sqlite')

    db = openDatabase(databasePath)

    expect(existsSync(databasePath)).toBe(true)
    expect(db.isOpen).toBe(true)
  })

  it('не переключает WAL для базы в памяти', () => {
    db = openDatabase(':memory:')

    expect(db.prepare('PRAGMA journal_mode').get()?.journal_mode).toBe('memory')
  })
})
