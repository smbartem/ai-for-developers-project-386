import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify'
import { healthRoutes } from './routes/health.js'

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger'>

export async function buildApp({ logger = true }: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger })
  await app.register(healthRoutes, { prefix: '/api' })
  return app
}
