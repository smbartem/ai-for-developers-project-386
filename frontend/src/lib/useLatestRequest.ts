import { useCallback, useEffect, useRef } from 'react'

interface LatestRequestHandlers<T> {
  onData: (data: T) => void
  onError: () => void
}

/**
 * Выполняет запросы и применяет результат только последнего из них.
 *
 * Каждый вызов отменяет обработку предыдущего ответа, а размонтирование
 * страницы делает неактуальными все незавершённые запросы.
 */
export function useLatestRequest() {
  const requestIdRef = useRef(0)

  useEffect(() => {
    return () => {
      requestIdRef.current += 1
    }
  }, [])

  return useCallback(
    async <T>(request: () => Promise<T>, { onData, onError }: LatestRequestHandlers<T>) => {
      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId

      try {
        const data = await request()

        if (requestId === requestIdRef.current) {
          onData(data)
        }
      } catch {
        if (requestId === requestIdRef.current) {
          onError()
        }
      }
    },
    [],
  )
}
