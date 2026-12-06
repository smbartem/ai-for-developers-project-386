import { isAbsolute, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import { loadConfig, OWNER_PROFILE } from './config.js'

describe('Профиль Владельца', () => {
  it('хранит параметры календаря в конфигурации бэкенда', () => {
    expect(OWNER_PROFILE).toEqual({
      displayName: 'Владелец',
      timezone: 'Europe/Moscow',
      workdayStart: { hour: 9, minute: 0 },
      workdayEnd: { hour: 18, minute: 0 },
      bookingWindowDays: 14,
    })
  })
})

describe('Конфигурация базы данных', () => {
  it('по умолчанию хранит файл в каталоге данных бэкенда', () => {
    const { databasePath } = loadConfig({})

    expect(isAbsolute(databasePath)).toBe(true)
    expect(databasePath).toContain(`${sep}backend${sep}data${sep}booking.sqlite`)
  })

  it('берёт путь к файлу из DATABASE_PATH', () => {
    const databasePath = '/tmp/booking-custom.sqlite'

    expect(loadConfig({ DATABASE_PATH: databasePath }).databasePath).toBe(databasePath)
  })
})
