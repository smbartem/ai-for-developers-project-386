import type { FastifyPluginAsync } from 'fastify'
import type { components } from '../../../types/api.js'
import { healthResponseSchema } from '../schemas.js'

type HealthResponse = components['schemas']['HealthResponse']

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/health',
    { schema: { response: { 200: healthResponseSchema } } },
    async (): Promise<HealthResponse> => ({ status: 'ok' }),
  )
}
