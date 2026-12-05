import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { buildApp } from './app.js'

const tempDirs: string[] = []

function createTempDatabasePath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'booking-app-'))
  tempDirs.push(dir)
  return join(dir, 'booking.sqlite')
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('GET /api/health', () => {
  it('reports the application as healthy', async () => {
    const app = await buildApp({ logger: false, dbPath: createTempDatabasePath() })

    try {
      const response = await app.inject({ method: 'GET', url: '/api/health' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ status: 'ok' })
    } finally {
      await app.close()
    }
  })
})

describe('buildApp: жизненный цикл базы данных', () => {
  it('открывает базу, применяет миграции и закрывает соединение на app.close()', async () => {
    const app = await buildApp({
      logger: false,
      dbPath: createTempDatabasePath(),
      now: () => 1_800_000_000_000,
    })

    try {
      expect(app.db.isOpen).toBe(true)
      expect(app.db.prepare('PRAGMA user_version').get()?.user_version).toBe(1)
      expect(app.now()).toBe(1_800_000_000_000)
    } finally {
      await app.close()
    }

    expect(app.db.isOpen).toBe(false)
  })
})
