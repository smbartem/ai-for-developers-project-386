import type { DatabaseSync } from 'node:sqlite'

/** Общие зависимости HTTP-хендлеров: соединение с БД и шов времени. */
export interface RouteDependencies {
  readonly db: DatabaseSync
  readonly now: () => number
}
