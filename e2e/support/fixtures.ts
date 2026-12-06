import { test as base } from '@playwright/test'
import { resetBookings } from './database'

interface Fixtures {
  cleanBookings: void
}

/** Перед каждым тестом список Записей начинается с чистого листа. */
export const test = base.extend<Fixtures>({
  cleanBookings: [
    // eslint-disable-next-line no-empty-pattern -- Playwright требует деструктуризацию фикстур
    async ({}, use) => {
      resetBookings()
      await use()
    },
    { auto: true },
  ],
})

export { expect } from '@playwright/test'
