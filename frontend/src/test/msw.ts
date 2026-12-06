import { setupServer } from 'msw/node'
import { createOpenApiHttp } from 'openapi-msw'
import type { paths } from '../../../types/api.js'

/** Типизированные хендлеры MSW по каноническому контракту API. */
export const http = createOpenApiHttp<paths>()

/**
 * Общий тестовый сервер: обработчики запросов задаются в тестах через
 * `server.use()`, а сбрасываются в `afterEach` из `setupTests.ts`.
 */
export const server = setupServer()

export { HttpResponse, delay } from 'msw'
