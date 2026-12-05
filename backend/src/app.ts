import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'

import { resolveDatabasePath } from './config.js'
import { openDatabase } from './db/database.js'
import { migrate } from './db/migrations.js'
import { healthRoutes } from './routes/health.js'

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger'> & {
  now?: () => number
  dbPath?: string
}

declare module 'fastify' {
  interface FastifyInstance {
    db: DatabaseSync
    now: () => number
  }
}

export async function buildApp({
  logger = true,
  now = Date.now,
  dbPath = resolveDatabasePath(),
}: BuildAppOptions = {}): Promise<FastifyInstance> {
  const db = openDatabase(dbPath)

  try {
    migrate(db)
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }

  try {
    const app = Fastify({ logger })

    app.decorate('db', db)
    app.decorate('now', now)
    app.addHook('onClose', async () => {
      if (db.isOpen) {
        db.close()
      }
    })

    await app.register(healthRoutes, { prefix: '/api' })

    return app
  } catch (error) {
    if (db.isOpen) {
      db.close()
    }
    throw error
  }
}
