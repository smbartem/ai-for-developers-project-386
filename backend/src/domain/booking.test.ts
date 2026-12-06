import { describe, expect, it } from 'vitest'
import {
  intervalsOverlap,
  normalizeGuestEmail,
  normalizeGuestName,
  validateGuestFields,
} from './booking.js'

describe('BOOK-02: нормализация имени и email', () => {
  it('BOOK-02: тримит имя и приводит email к нижнему регистру', () => {
    expect(normalizeGuestName('  Анна  ')).toBe('Анна')
    expect(normalizeGuestEmail('  Anna.Petrova@Example.COM ')).toBe('anna.petrova@example.com')
  })
})

describe('BOOK-07: валидация полей Записи', () => {
  it('BOOK-07: пустое или пробельное имя требует имя', () => {
    expect(validateGuestFields({ guestName: '   ', guestEmail: 'anna@example.com' })).toEqual({
      guestName: 'Укажите имя.',
    })
  })

  it('BOOK-07: имя длиннее 100 символов после trim отклоняется', () => {
    expect(
      validateGuestFields({
        guestName: `  ${'А'.repeat(101)}  `,
        guestEmail: 'anna@example.com',
      }),
    ).toEqual({ guestName: 'Имя должно быть не длиннее 100 символов.' })
  })

  it('BOOK-07: пустой или пробельный email требует email', () => {
    expect(validateGuestFields({ guestName: 'Анна', guestEmail: '   ' })).toEqual({
      guestEmail: 'Укажите email.',
    })
  })

  it('BOOK-07: email короче 3 символов отклоняется', () => {
    expect(validateGuestFields({ guestName: 'Анна', guestEmail: 'a@' })).toEqual({
      guestEmail: 'Укажите корректный email.',
    })
  })

  it('BOOK-07: email длиннее 254 символов отклоняется', () => {
    expect(
      validateGuestFields({ guestName: 'Анна', guestEmail: `${'a'.repeat(250)}@b.co` }),
    ).toEqual({ guestEmail: 'Email слишком длинный.' })
  })

  it('BOOK-07: email неверного формата отклоняется', () => {
    expect(validateGuestFields({ guestName: 'Анна', guestEmail: 'anna@example' })).toEqual({
      guestEmail: 'Укажите корректный email.',
    })
  })

  it('BOOK-07: валидные поля и повторный email проходят проверку', () => {
    expect(validateGuestFields({ guestName: '  Анна ', guestEmail: ' Anna@Example.com ' })).toEqual(
      {},
    )
    expect(validateGuestFields({ guestName: 'Игорь', guestEmail: 'anna@example.com' })).toEqual({})
  })

  it('BOOK-07: граничные длины 100 и 254 символов допустимы', () => {
    expect(
      validateGuestFields({
        guestName: 'А'.repeat(100),
        guestEmail: `${'a'.repeat(249)}@b.co`,
      }),
    ).toEqual({})
  })

  it('BOOK-07: возвращает сообщения для обоих невалидных полей', () => {
    expect(validateGuestFields({ guestName: '', guestEmail: 'bad' })).toEqual({
      guestName: 'Укажите имя.',
      guestEmail: 'Укажите корректный email.',
    })
  })
})

describe('BOOK-03: пересечение полуоткрытых интервалов', () => {
  it('BOOK-03: соседние интервалы 10:00–10:30 и 10:30–11:00 не пересекаются', () => {
    expect(intervalsOverlap({ start: 600, end: 630 }, { start: 630, end: 660 })).toBe(false)
    expect(intervalsOverlap({ start: 630, end: 660 }, { start: 600, end: 630 })).toBe(false)
  })

  it('BOOK-03: интервалы 10:00–10:30 и 10:15–10:45 пересекаются', () => {
    expect(intervalsOverlap({ start: 600, end: 630 }, { start: 615, end: 645 })).toBe(true)
    expect(intervalsOverlap({ start: 615, end: 645 }, { start: 600, end: 630 })).toBe(true)
  })

  it('BOOK-03: совпадающий и вложенный интервалы пересекаются', () => {
    expect(intervalsOverlap({ start: 600, end: 630 }, { start: 600, end: 630 })).toBe(true)
    expect(intervalsOverlap({ start: 600, end: 660 }, { start: 615, end: 630 })).toBe(true)
    expect(intervalsOverlap({ start: 615, end: 630 }, { start: 600, end: 660 })).toBe(true)
  })
})
