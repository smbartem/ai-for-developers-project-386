import { expect, test } from '../support/fixtures'

test('ADM-04: пустая Админка показывает пустое состояние без ошибки и загрузки', async ({
  page,
}) => {
  await page.goto('/admin')

  await expect(page.getByRole('heading', { level: 1, name: 'Предстоящие записи' })).toBeVisible()
  await expect(page.getByText('Время — Москва (UTC+3)', { exact: true })).toBeVisible()

  // Фикстура очистила Записи, поэтому загрузка обязана закончиться пустым состоянием.
  await expect(page.getByText('Пока нет предстоящих записей.', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Записаться' })).toHaveAttribute(
    'href',
    '/booking',
  )

  // Пустота — это не ошибка и не вечная загрузка: ни alert, ни aria-busy, ни статуса загрузки.
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Предстоящие записи' })).toHaveAttribute(
    'aria-busy',
    'false',
  )
  await expect(page.getByRole('status')).toHaveText('Записи загружены')
})
