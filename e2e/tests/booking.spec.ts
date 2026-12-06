import { expect, test } from '../support/fixtures'
import {
  chooseFreeSlotOnSecondDay,
  continueToConfirm,
  fillGuest,
  openBooking,
  submitBooking,
} from '../support/booking'
import { countAvailableSlots, formatSlotRange } from '../support/labels'

const GUEST = { name: 'Анна Смирнова', email: 'anna.smirnova@example.com' }

test('BOOK-13: Гость записывается на свободный Слот и видит Запись в Админке', async ({ page }) => {
  await openBooking(page)

  const target = await chooseFreeSlotOnSecondDay(page)
  const freeBefore = countAvailableSlots(target.day)
  const range = formatSlotRange(target.slot.startsAt, target.slot.endsAt, target.timezone)

  await continueToConfirm(page)
  await fillGuest(page, GUEST)
  await submitBooking(page)

  await expect(page).toHaveURL(/\/booking\/success$/)
  await expect(
    page.getByRole('heading', { name: 'Запись подтверждена. До встречи!' }),
  ).toBeVisible()

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Предстоящие записи' })).toBeVisible()
  await expect(page.getByRole('heading', { name: GUEST.name })).toBeVisible()
  await expect(page.getByText(GUEST.email, { exact: true })).toBeVisible()

  await page.goto(`/booking?date=${target.day.date}`)
  await expect(page.getByText(`Свободно ${freeBefore - 1}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('radio', { name: `${range}, занято`, exact: true })).toBeDisabled()
})
