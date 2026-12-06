import type { RouteHandler } from 'fastify'

import type { operations } from '../../types/api.js'

/**
 * Типизированная карта HTTP-хендлеров поверх канонических `operations`.
 *
 * Glue вызывает хендлер по `operationId`; адаптер переносит в Fastify форму
 * запроса и ответа из `types/api.d.ts`. `types/api.d.ts` остаётся единственным
 * источником типов, а несовпадение имён операций ловится компилятором.
 */

type JsonBody<T> = T extends { content: { 'application/json': infer Body } } ? Body : never

type SuccessBody<K extends keyof operations> = JsonBody<
  operations[K]['responses'][Extract<keyof operations[K]['responses'], 200 | 201>]
>

type QueryOf<K extends keyof operations> = operations[K]['parameters'] extends {
  query?: infer Query
}
  ? [Query] extends [undefined | null]
    ? Record<string, never>
    : Required<NonNullable<Query>>
  : Record<string, never>

type BodyOf<K extends keyof operations> = operations[K] extends {
  requestBody: { content: { 'application/json': infer Body } }
}
  ? Body
  : never

export type RouteHandlers = {
  [K in keyof operations]: RouteHandler<{
    Querystring: QueryOf<K>
    Body: BodyOf<K>
    Reply: SuccessBody<K>
  }>
}
