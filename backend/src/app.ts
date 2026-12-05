import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify'
import { ApiError, internalError, notFound, toErrorResponse } from './errors.js'
import { healthRoutes } from './routes/health.js'

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger'>

function isApiRequest(url: string): boolean {
  const path = url.split('?', 1)[0] ?? ''
  return path === '/api' || path.startsWith('/api/')
}

export async function buildApp({ logger = true }: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger })

  app.addHook('onSend', async (request, reply, payload) => {
    if (isApiRequest(request.url)) {
      reply.header('Cache-Control', 'no-store')
    }

    return payload
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send(toErrorResponse(error))
    }

    request.log.error({ err: error }, 'unhandled request error')

    const fallback = internalError()
    return reply.status(fallback.statusCode).send(toErrorResponse(fallback))
  })

  app.setNotFoundHandler((_request, reply) => {
    const error = notFound()
    return reply.status(error.statusCode).send(toErrorResponse(error))
  })

  await app.register(healthRoutes, { prefix: '/api' })
  return app
}
