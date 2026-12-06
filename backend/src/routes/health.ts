import type { RouteHandlers } from '../route-handlers.js'

export const readHealth: RouteHandlers['readHealth'] = async () => ({ status: 'ok' })
