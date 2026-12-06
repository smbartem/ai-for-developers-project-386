import { expect, test } from '../support/fixtures'
import {
  chooseFreeSlotOnSecondDay,
  continueToConfirm,
  fillGuest,
  openBooking,
  submitBooking,
} from '../support/booking'
import { formatSlotRange } from '../support/labels'

const CONFLICT_MESSAGE = 'Это время уже занято. Выберите другой слот.'
const GUEST_A = { name: 'Ирина Волкова', email: 'irina.volkova@example.com' }
const GUEST_B = { name: 'Пётр Соколов', email: 'petr.sokolov@example.com' }

test('UI-10: устаревшая форма получает 409 и возвращает к выбору Слота', async ({
  page,
  context,
}) => {
  const stalePage = await context.newPage()

  await openBooking(stalePage)
  const target = await chooseFreeSlotOnSecondDay(stalePage)
  await continueToConfirm(stalePage)
  await fillGuest(stalePage, GUEST_B)

  await openBooking(page)
  const sameTarget = await chooseFreeSlotOnSecondDay(page)
  expect(sameTarget.slot.startsAt).toBe(target.slot.startsAt)
  await continueToConfirm(page)
  await fillGuest(page, GUEST_A)
  await submitBooking(page)

  await expect(page).toHaveURL(/\/booking\/success$/)
  await expect(
    page.getByRole('heading', { name: 'Запись подтверждена. До встречи!' }),
  ).toBeVisible()

  await submitBooking(stalePage)

  await expect(stalePage).toHaveURL(new RegExp(`/booking\\?date=${target.day.date}$`))
  await expect(stalePage.getByRole('alert')).toHaveText(CONFLICT_MESSAGE)
  await expect(stalePage.getByText('Выбранное время: —')).toBeVisible()
  await expect(stalePage.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

  const range = formatSlotRange(target.slot.startsAt, target.slot.endsAt, target.timezone)
  await expect(
    stalePage.getByRole('radio', { name: `${range}, занято`, exact: true }),
  ).toBeDisabled()

  await chooseFreeSlotOnSecondDay(stalePage)
  await continueToConfirm(stalePage)
  await expect(stalePage.getByLabel('Имя')).toHaveValue(GUEST_B.name)
  await expect(stalePage.getByLabel('Email')).toHaveValue(GUEST_B.email)
})
