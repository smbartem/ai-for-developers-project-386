import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import {
  chooseFreeSlotOnSecondDay,
  continueToConfirm,
  fillGuest,
  openBooking,
  submitBooking,
} from '../support/booking'

const GUEST = { name: 'Ольга Кузнецова', email: 'olga.kuznetsova@example.com' }
const SUCCESS_TITLE = 'Запись подтверждена. До встречи!'
const BOOKING_TITLE = 'Запись на звонок'

/** `/booking` после загрузки дописывает `?date=...`, поэтому сверяем только pathname. */
async function expectBookingPath(page: Page): Promise<void> {
  await expect(page).toHaveURL((url) => url.pathname === '/booking')
  await expect(page.getByRole('heading', { name: BOOKING_TITLE })).toBeVisible()
  await expect(page.getByRole('heading', { name: SUCCESS_TITLE })).toHaveCount(0)
}

test('UI-11: guard не показывает подтверждение без Записи и после перезагрузки', async ({
  page,
}) => {
  await page.goto('/booking/success')
  await expectBookingPath(page)

  await openBooking(page)
  await chooseFreeSlotOnSecondDay(page)
  await continueToConfirm(page)
  await fillGuest(page, GUEST)
  await submitBooking(page)

  await expect(page).toHaveURL(/\/booking\/success$/)
  await expect(page.getByRole('heading', { name: SUCCESS_TITLE })).toBeVisible()

  await page.reload()
  await expectBookingPath(page)
})
