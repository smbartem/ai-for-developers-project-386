import { expect, test } from '../support/fixtures'
import {
  chooseFreeSlotOnSecondDay,
  continueToConfirm,
  fillGuest,
  openBooking,
  submitBooking,
} from '../support/booking'
import { IRINA, PETR } from '../support/guests'
import { CONFLICT_MESSAGE, SUCCESS_TITLE } from '../support/texts'

test('UI-10: устаревшая форма получает 409 и возвращает к выбору Слота', async ({
  page,
  context,
}) => {
  const stalePage = await context.newPage()

  await openBooking(stalePage)
  const target = await chooseFreeSlotOnSecondDay(stalePage)
  await continueToConfirm(stalePage)
  await fillGuest(stalePage, PETR)

  await openBooking(page)
  const sameTarget = await chooseFreeSlotOnSecondDay(page)
  expect(sameTarget.slot.startsAt).toBe(target.slot.startsAt)
  await continueToConfirm(page)
  await fillGuest(page, IRINA)
  await submitBooking(page)

  await expect(page).toHaveURL(/\/booking\/success$/)
  await expect(page.getByRole('heading', { name: SUCCESS_TITLE })).toBeVisible()

  await submitBooking(stalePage)

  await expect(stalePage).toHaveURL(new RegExp(`/booking\\?date=${target.day.date}$`))
  await expect(stalePage.getByRole('alert')).toHaveText(CONFLICT_MESSAGE)
  await expect(stalePage.getByText('Выбранное время: —')).toBeVisible()
  await expect(stalePage.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

  await expect(
    stalePage.getByRole('radio', { name: `${target.range}, занято`, exact: true }),
  ).toBeDisabled()

  await chooseFreeSlotOnSecondDay(stalePage)
  await continueToConfirm(stalePage)
  await expect(stalePage.getByLabel('Имя')).toHaveValue(PETR.name)
  await expect(stalePage.getByLabel('Email')).toHaveValue(PETR.email)
})
