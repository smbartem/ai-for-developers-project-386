import { useCallback, useEffect, useRef, useState } from 'react'

import type { components } from '../../../types/api.js'
import { getSlots } from '../api/client'

type SlotsResponse = components['schemas']['SlotsResponse']

export type SlotsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: SlotsResponse }

interface SlotsRequest {
  version: number
  promise: Promise<SlotsResponse>
}

export interface UseSlotsOptions {
  /** Загружать ли расписание; `false` оставляет состояние `loading`. */
  enabled?: boolean
}

/**
 * Загружает расписание Слотов и переживает повторный запуск эффекта в StrictMode.
 *
 * Запрос кэшируется по версии: StrictMode переиспользует то же обещание, а
 * `reload` увеличивает версию и запускает новый запрос.
 */
export function useSlots({ enabled = true }: UseSlotsOptions = {}) {
  const [state, setState] = useState<SlotsState>({ status: 'loading' })
  const [version, setVersion] = useState(0)
  const requestRef = useRef<SlotsRequest | null>(null)

  useEffect(() => {
    if (!enabled) {
      return
    }

    let isActive = true

    if (requestRef.current?.version !== version) {
      requestRef.current = { version, promise: getSlots() }
    }

    requestRef.current.promise.then(
      (data) => {
        if (isActive) {
          setState({ status: 'ready', data })
        }
      },
      () => {
        if (isActive) {
          setState({ status: 'error' })
        }
      },
    )

    return () => {
      isActive = false
    }
  }, [enabled, version])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setVersion((current) => current + 1)
  }, [])

  return { state, reload }
}
