import { isAbsolute, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import { loadConfig } from './config.js'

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
