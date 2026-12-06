import { fileURLToPath } from 'node:url'

/** Выделенные порты, чтобы E2E не мешали `pnpm dev` и рабочей базе. */
export const API_PORT = 3101
export const WEB_PORT = 5174
export const API_URL = `http://127.0.0.1:${API_PORT}`
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`

/**
 * Временная база прогона. В тестовом процессе путь приходит из
 * `E2E_DATABASE_PATH`, который выставляет `playwright.config.ts`; фолбэк нужен,
 * если файл импортируют вне Playwright.
 */
export const DATABASE_PATH =
  process.env.E2E_DATABASE_PATH ?? fileURLToPath(new URL('../.tmp/booking.sqlite', import.meta.url))
