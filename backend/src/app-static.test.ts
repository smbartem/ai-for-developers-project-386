import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { buildApp } from './app.js'

const tempDirs: string[] = []

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'booking-static-'))
  tempDirs.push(dir)
  return dir
}

function createWebRoot(): string {
  const dir = createTempDir()
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Календарь звонков</title>')
  writeFileSync(join(dir, 'assets', 'app.js'), 'console.log("app")')
  return dir
}

function createDatabasePath(): string {
  return join(createTempDir(), 'booking.sqlite')
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Раздача собранного фронтенда', () => {
  it('SPA-01: корень и клиентские маршруты отдают index.html', async () => {
    const app = await buildApp({
      logger: false,
      dbPath: createDatabasePath(),
      webRoot: createWebRoot(),
    })

    try {
      for (const url of ['/', '/booking', '/booking/confirm', '/booking/success', '/admin']) {
        const response = await app.inject({ method: 'GET', url })

        expect(response.statusCode).toBe(200)
        expect(response.headers['content-type']).toContain('text/html')
        expect(response.body).toContain('Календарь звонков')
        expect(response.headers['cache-control']).toBe('no-store')
      }
    } finally {
      await app.close()
    }
  })

  it('SPA-02: существующий ассет отдаётся, отсутствующий получает 404', async () => {
    const app = await buildApp({
      logger: false,
      dbPath: createDatabasePath(),
      webRoot: createWebRoot(),
    })

    try {
      const asset = await app.inject({ method: 'GET', url: '/assets/app.js' })
      expect(asset.statusCode).toBe(200)
      expect(asset.body).toBe('console.log("app")')

      const missing = await app.inject({ method: 'GET', url: '/assets/missing.js' })
      expect(missing.statusCode).toBe(404)
      expect(missing.json()).toEqual({
        error: { code: 'NOT_FOUND', message: 'Запрос не найден.' },
      })
    } finally {
      await app.close()
    }
  })

  it('SPA-03: неизвестный API остаётся JSON-404 при включённом фронтенде', async () => {
    const app = await buildApp({
      logger: false,
      dbPath: createDatabasePath(),
      webRoot: createWebRoot(),
    })

    try {
      const response = await app.inject({ method: 'GET', url: '/api/unknown' })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({
        error: { code: 'NOT_FOUND', message: 'Запрос не найден.' },
      })
    } finally {
      await app.close()
    }
  })

  it('SPA-04: без собранного фронтенда не-API маршрут отдаёт JSON-404', async () => {
    const app = await buildApp({
      logger: false,
      dbPath: createDatabasePath(),
      webRoot: createTempDir(),
    })

    try {
      const response = await app.inject({ method: 'GET', url: '/booking' })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({
        error: { code: 'NOT_FOUND', message: 'Запрос не найден.' },
      })
    } finally {
      await app.close()
    }
  })
})
