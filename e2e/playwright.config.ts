import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'
import { API_PORT, API_URL, DATABASE_PATH, WEB_PORT, WEB_URL } from './support/env'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const reportDir = fileURLToPath(new URL('./playwright-report', import.meta.url))
const outputDir = fileURLToPath(new URL('./test-results', import.meta.url))

// Фикстура очистки БД работает в тестовом процессе и читает путь оттуда же.
process.env.E2E_DATABASE_PATH = DATABASE_PATH

/** Общие поля обоих dev-серверов: репозиторий, таймауты, логи и остановка. */
function webServerBase() {
  return {
    cwd: repoRoot,
    reuseExistingServer: false,
    timeout: 120_000,
    gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 10_000 },
    stdout: 'pipe' as const,
    stderr: 'pipe' as const,
  }
}

/**
 * E2E запускаются на выделенных портах и временной базе, чтобы не мешать
 * `pnpm dev` и не трогать рабочую SQLite. Серверы поднимает и останавливает
 * сам Playwright; `reuseExistingServer` выключен, чтобы не подключиться
 * к чужому процессу.
 */
export default defineConfig({
  testDir: './tests',
  outputDir,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI
    ? [['github'], ['html', { outputFolder: reportDir, open: 'never' }]]
    : [['list'], ['html', { outputFolder: reportDir, open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      ...webServerBase(),
      name: 'api',
      command: 'pnpm --filter backend exec tsx src/server.ts',
      url: `${API_URL}/api/health`,
      env: {
        PORT: String(API_PORT),
        HOST: '127.0.0.1',
        DATABASE_PATH,
        E2E_DATABASE_PATH: DATABASE_PATH,
      },
    },
    {
      ...webServerBase(),
      name: 'web',
      // Порт Vite берёт из VITE_DEV_PORT, чтобы не дублировать его в команде.
      command: 'pnpm --filter frontend exec vite --host 127.0.0.1 --strictPort',
      url: WEB_URL,
      env: {
        VITE_DEV_PORT: String(WEB_PORT),
        VITE_API_PROXY_TARGET: API_URL,
        E2E_DATABASE_PATH: DATABASE_PATH,
      },
    },
  ],
})
