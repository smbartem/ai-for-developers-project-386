import { expect, test } from '../support/fixtures'
import {
  chooseFreeSlotOnSecondDay,
  continueToConfirm,
  fillGuest,
  openBooking,
  submitBooking,
} from '../support/booking'
import { countAvailableSlots } from '../support/api'
import { ANNA } from '../support/guests'
import { SUCCESS_TITLE } from '../support/texts'

test('BOOK-13: Гость записывается на свободный Слот и видит Запись в Админке', async ({ page }) => {
  await openBooking(page)

  const target = await chooseFreeSlotOnSecondDay(page)
  const freeBefore = countAvailableSlots(target.day)

  await continueToConfirm(page)
  await fillGuest(page, ANNA)
  await submitBooking(page)

  await expect(page).toHaveURL(/\/booking\/success$/)
  await expect(page.getByRole('heading', { name: SUCCESS_TITLE })).toBeVisible()

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Предстоящие записи' })).toBeVisible()
  await expect(page.getByRole('heading', { name: ANNA.name })).toBeVisible()
  await expect(page.getByText(ANNA.email, { exact: true })).toBeVisible()

  await page.goto(`/booking?date=${target.day.date}`)
  await expect(page.getByText(`Свободно ${freeBefore - 1}`, { exact: true })).toBeVisible()
  await expect(
    page.getByRole('radio', { name: `${target.range}, занято`, exact: true }),
  ).toBeDisabled()
})
