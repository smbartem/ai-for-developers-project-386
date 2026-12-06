import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'
import { DATABASE_PATH } from './support/database'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const reportDir = fileURLToPath(new URL('./playwright-report', import.meta.url))
const outputDir = fileURLToPath(new URL('./test-results', import.meta.url))

const API_PORT = 3101
const WEB_PORT = 5174
const API_URL = `http://127.0.0.1:${API_PORT}`
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`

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
      name: 'api',
      command: 'pnpm --filter backend exec tsx src/server.ts',
      cwd: repoRoot,
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        PORT: String(API_PORT),
        HOST: '127.0.0.1',
        DATABASE_PATH,
      },
    },
    {
      name: 'web',
      command: `pnpm --filter frontend exec vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      cwd: repoRoot,
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        VITE_DEV_PORT: String(WEB_PORT),
        VITE_API_PROXY_TARGET: API_URL,
      },
    },
  ],
})
