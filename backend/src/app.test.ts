import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'

import { buildApp } from './app.js'
import {
  ApiError,
  ERROR_MESSAGES,
  ERROR_STATUS,
  internalError,
  notFound,
  serviceUnavailable,
  slotTaken,
  slotUnavailable,
  validationFailed,
} from './errors.js'
import type { components } from '../../types/api.js'

type ErrorCode = components['schemas']['ErrorCode']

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

interface ErrorCase {
  code: ErrorCode
  status: number
  message: string
  create: () => ApiError
}

const ERROR_CASES: readonly ErrorCase[] = [
  {
    code: 'VALIDATION_FAILED',
    status: 400,
    message: 'Проверьте поля формы.',
    create: () => validationFailed({ guestName: 'Укажите имя.' }),
  },
  {
    code: 'NOT_FOUND',
    status: 404,
    message: 'Запрос не найден.',
    create: () => notFound(),
  },
  {
    code: 'SLOT_TAKEN',
    status: 409,
    message: 'Это время уже занято. Выберите другой слот.',
    create: () => slotTaken(),
  },
  {
    code: 'SLOT_UNAVAILABLE',
    status: 422,
    message: 'Это время недоступно для записи. Выберите другое.',
    create: () => slotUnavailable(),
  },
  {
    code: 'INTERNAL_ERROR',
    status: 500,
    message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
    create: () => internalError(),
  },
  {
    code: 'SERVICE_UNAVAILABLE',
    status: 503,
    message: 'Сервис временно недоступен, попробуйте ещё раз.',
    create: () => serviceUnavailable(),
  },
]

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

describe('Ошибки и служебные маршруты', () => {
  let app: FastifyInstance

  beforeEach(async () => {
    app = await buildApp({ logger: false, dbPath: createTempDatabasePath() })
  })

  afterEach(async () => {
    await app.close()
  })

  it('API-01: неизвестный маршрут или метод отдаёт 404 NOT_FOUND', async () => {
    const requests = [
      { method: 'GET', url: '/api/unknown' },
      { method: 'POST', url: '/api/health' },
    ]

    for (const request of requests) {
      const response = await app.inject(request)

      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({
        error: { code: 'NOT_FOUND', message: 'Запрос не найден.' },
      })
    }
  })

  it('API-02: ошибки отдаются в конверте, details есть только у 400', async () => {
    app.get('/api/test/validation', async () => {
      throw validationFailed({ guestName: 'Укажите имя.' })
    })
    app.get('/api/test/conflict-with-details', async () => {
      throw new ApiError('SLOT_TAKEN', { details: { guestName: 'не должно попасть в ответ' } })
    })

    const validation = await app.inject({ method: 'GET', url: '/api/test/validation' })
    expect(validation.statusCode).toBe(400)
    expect(validation.json()).toEqual({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Проверьте поля формы.',
        details: { guestName: 'Укажите имя.' },
      },
    })

    const conflict = await app.inject({ method: 'GET', url: '/api/test/conflict-with-details' })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json()).toEqual({
      error: { code: 'SLOT_TAKEN', message: 'Это время уже занято. Выберите другой слот.' },
    })
  })

  it('API-03: карта кодов и русских текстов совпадает со спекой', () => {
    expect(ERROR_MESSAGES).toEqual({
      VALIDATION_FAILED: 'Проверьте поля формы.',
      NOT_FOUND: 'Запрос не найден.',
      SLOT_TAKEN: 'Это время уже занято. Выберите другой слот.',
      SLOT_UNAVAILABLE: 'Это время недоступно для записи. Выберите другое.',
      INTERNAL_ERROR: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
      SERVICE_UNAVAILABLE: 'Сервис временно недоступен, попробуйте ещё раз.',
    })
    expect(ERROR_STATUS).toEqual({
      VALIDATION_FAILED: 400,
      NOT_FOUND: 404,
      SLOT_TAKEN: 409,
      SLOT_UNAVAILABLE: 422,
      INTERNAL_ERROR: 500,
      SERVICE_UNAVAILABLE: 503,
    })
  })

  it('API-03: фабрики ошибок отдают статус, код и текст из спеки', () => {
    for (const expected of ERROR_CASES) {
      const error = expected.create()

      expect(error.statusCode).toBe(expected.status)
      expect(error.code).toBe(expected.code)
      expect(error.message).toBe(expected.message)
    }
  })

  it('API-04: 500 не раскрывает стек и внутренние детали', async () => {
    app.get('/api/test/boom', async () => {
      throw new Error('SECRET_INTERNAL_DETAIL')
    })

    const response = await app.inject({ method: 'GET', url: '/api/test/boom' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
      },
    })
    expect(response.body).not.toContain('SECRET_INTERNAL_DETAIL')
    expect(response.body).not.toContain('stack')
    expect(response.body).not.toContain('Error')

    expect(serviceUnavailable()).toMatchObject({
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Сервис временно недоступен, попробуйте ещё раз.',
    })
  })

  it('API-05: GET /api/health возвращает ровно { status: "ok" }', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('API-06: нет CORS и версии в пути, все ответы /api с Cache-Control: no-store', async () => {
    app.get('/api/test/conflict', async () => {
      throw slotTaken()
    })

    const health = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'http://localhost:5173' },
    })
    expect(health.headers['cache-control']).toBe('no-store')
    expect(health.headers['access-control-allow-origin']).toBeUndefined()

    const missing = await app.inject({ method: 'GET', url: '/api/missing' })
    expect(missing.headers['cache-control']).toBe('no-store')

    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/api/health',
      headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'GET' },
    })
    expect(preflight.statusCode).toBe(404)
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined()
    expect(preflight.headers['cache-control']).toBe('no-store')

    const conflict = await app.inject({ method: 'GET', url: '/api/test/conflict' })
    expect(conflict.headers['cache-control']).toBe('no-store')

    const versioned = await app.inject({ method: 'GET', url: '/api/v1/health' })
    expect(versioned.statusCode).toBe(404)
    expect(versioned.json().error.code).toBe('NOT_FOUND')
    expect(versioned.headers['cache-control']).toBe('no-store')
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
