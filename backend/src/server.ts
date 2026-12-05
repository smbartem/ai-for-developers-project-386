import type { FastifyServerOptions } from 'fastify'
import { buildApp } from './app.js'
import { loadConfig } from './config.js'

const config = loadConfig()

const logger: FastifyServerOptions['logger'] = config.isProduction
  ? true
  : {
      transport: {
        target: 'pino-pretty',
        options: {
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
        },
      },
    }

const app = await buildApp({ logger, dbPath: config.databasePath })

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info({ signal }, 'shutting down')
  await app.close()
  process.exit(0)
}

process.once('SIGINT', () => void shutdown('SIGINT'))
process.once('SIGTERM', () => void shutdown('SIGTERM'))

try {
  await app.listen({ port: config.port, host: config.host })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
