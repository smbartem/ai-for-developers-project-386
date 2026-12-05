import { useLocation } from 'react-router'

/** Показывает текущий путь и query только в тестах маршрутизации. */
export function LocationProbe() {
  const location = useLocation()

  return (
    <span data-testid="location" hidden>
      {location.pathname}
      {location.search}
    </span>
  )
}
