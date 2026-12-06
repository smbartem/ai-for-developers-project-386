import { expect, type Page } from '@playwright/test'
import { findFreeSlotOnSecondDay, type SlotTarget } from './api'
import type { Guest } from './guests'
import { BOOKING_TITLE } from './texts'
import { formatSlotRange } from './time'

export interface SelectedSlot extends SlotTarget {
  readonly range: string
}

/** Номер дня месяца из `YYYY-MM-DD`. */
function dayNumber(date: string): number {
  return Number(date.slice(8, 10))
}

/**
 * Ограничивает одну попытку выбора, чтобы однократный повтор после сдвига окна
 * успевал уложиться в общий таймаут теста.
 */
const SELECTION_TIMEOUT = 10_000

/** Главная → «Записаться» → `/booking`. */
export async function openBooking(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Записаться' }).click()
  await expect(page).toHaveURL(/\/booking$/)
  await expect(page.getByRole('heading', { name: BOOKING_TITLE })).toBeVisible()
}

/** Выбирает день по номеру в таблице и свободный Слот через радиогруппу. */
async function selectTarget(page: Page, target: SlotTarget): Promise<SelectedSlot> {
  await page
    .getByRole('table')
    .getByRole('button', { name: new RegExp(`^${dayNumber(target.day.date)}\\s`) })
    .click({ timeout: SELECTION_TIMEOUT })

  const range = formatSlotRange(target.slot.startsAt, target.slot.endsAt, target.timezone)
  await page
    .getByRole('radio', { name: `${range}, свободно`, exact: true })
    .check({ timeout: SELECTION_TIMEOUT })

  return { ...target, range }
}

/**
 * Выбирает первый свободный Слот дня D2, взяв его из реального API.
 *
 * Если прогон пересёк полночь между чтением Слотов и выбором, окно записи
 * сдвинулось: перечитываем Слоты один раз и повторяем выбор. Вторая неудача —
 * настоящая ошибка и пробрасывается наружу.
 */
export async function chooseFreeSlotOnSecondDay(page: Page): Promise<SelectedSlot> {
  const target = await findFreeSlotOnSecondDay()

  try {
    return await selectTarget(page, target)
  } catch {
    const retryTarget = await findFreeSlotOnSecondDay()
    return selectTarget(page, retryTarget)
  }
}

/** «Продолжить» ведёт на форму подтверждения выбранного Слота. */
export async function continueToConfirm(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(page).toHaveURL(/\/booking\/confirm\?/)
  await expect(page.getByRole('heading', { name: 'Подтверждение записи' })).toBeVisible()
}

export async function fillGuest(page: Page, guest: Guest): Promise<void> {
  await page.getByLabel('Имя').fill(guest.name)
  await page.getByLabel('Email').fill(guest.email)
}

/** «Подтвердить запись» отправляет форму на реальный API. */
export async function submitBooking(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Подтвердить запись' }).click()
}
