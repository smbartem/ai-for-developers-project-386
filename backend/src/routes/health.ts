import type { FastifyPluginAsync } from 'fastify'
import type { components } from '../../../types/api.js'

type HealthResponse = components['schemas']['HealthResponse']

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (): Promise<HealthResponse> => ({ status: 'ok' }))
}
