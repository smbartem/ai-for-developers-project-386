import { useEffect, useState } from 'react'

interface HealthResponse {
  status: string
  uptime: number
  timestamp: string
}

type HealthState =
  | { status: 'checking' }
  | { status: 'ok'; uptime: number; timestamp: string }
  | { status: 'error' }

export function App() {
  const [health, setHealth] = useState<HealthState>({ status: 'checking' })

  useEffect(() => {
    const controller = new AbortController()

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data: HealthResponse = await response.json()
        setHealth({ status: 'ok', uptime: data.uptime, timestamp: data.timestamp })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        console.error(error)
        setHealth({ status: 'error' })
      }
    }

    void checkHealth()

    return () => controller.abort()
  }, [])

  return (
    <main className="page">
      <section className="card">
        <p className="eyebrow">Учебный проект Хекслета</p>
        <h1>Календарь звонков</h1>
        <p className="lead">
          Каркас приложения: React и Vite на фронтенде, Fastify на бэкенде. Один репозиторий, два
          приложения.
        </p>

        <div className={`status status--${health.status}`} role="status">
          <span className="status__dot" aria-hidden="true" />
          {health.status === 'checking' && 'Проверяем API…'}
          {health.status === 'ok' && `API отвечает — uptime ${health.uptime.toFixed(1)} с`}
          {health.status === 'error' && 'API недоступен — запусти pnpm dev'}
        </div>

        <dl className="meta">
          <div>
            <dt>Фронтенд</dt>
            <dd>
              <a href="http://localhost:5173">http://localhost:5173</a>
            </dd>
          </div>
          <div>
            <dt>API</dt>
            <dd>
              <a href="http://localhost:3000/api/health">http://localhost:3000/api/health</a>
            </dd>
          </div>
        </dl>
      </section>
    </main>
  )
}
