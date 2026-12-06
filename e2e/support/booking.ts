import { expect, type Page } from '@playwright/test'
import { findFreeSlotOnSecondDay, type SlotTarget } from './api'
import { countAvailableSlots, dayAriaLabel, formatSlotRange, todayInTimeZone } from './labels'

export interface SelectedSlot extends SlotTarget {
  readonly range: string
}

export interface Guest {
  readonly name: string
  readonly email: string
}

/** Главная → «Записаться» → `/booking`. */
export async function openBooking(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Записаться' }).click()
  await expect(page).toHaveURL(/\/booking$/)
  await expect(page.getByRole('heading', { name: 'Запись на звонок' })).toBeVisible()
}

/** Выбирает первый свободный Слот дня D2, взяв его из реального API. */
export async function chooseFreeSlotOnSecondDay(page: Page): Promise<SelectedSlot> {
  const target = await findFreeSlotOnSecondDay()
  const isToday = target.day.date === todayInTimeZone(new Date(), target.timezone)
  const label = dayAriaLabel(target.day.date, countAvailableSlots(target.day), isToday)

  await page.getByRole('button', { name: label, exact: true }).click()

  const range = formatSlotRange(target.slot.startsAt, target.slot.endsAt, target.timezone)
  await page.getByRole('radio', { name: `${range}, свободно`, exact: true }).check()

  return { ...target, range }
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
