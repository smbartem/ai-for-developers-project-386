import { fileURLToPath } from 'node:url'

export interface AppConfig {
  host: string
  port: number
  isProduction: boolean
  databasePath: string
}

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 3000

export const DEFAULT_DATABASE_PATH = fileURLToPath(
  new URL('../data/booking.sqlite', import.meta.url),
)

export function resolveDatabasePath(env: NodeJS.ProcessEnv = process.env): string {
  return env.DATABASE_PATH || DEFAULT_DATABASE_PATH
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rawPort = env.PORT ?? String(DEFAULT_PORT)
  const port = Number(rawPort)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer between 1 and 65535, got "${rawPort}"`)
  }

  return {
    host: env.HOST ?? DEFAULT_HOST,
    port,
    isProduction: env.NODE_ENV === 'production',
    databasePath: resolveDatabasePath(env),
  }
}
