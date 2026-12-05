import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Header } from './Header'
import styles from './Layout.module.css'

export function Layout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const previousPathname = useRef(pathname)

  // После перехода фокус уходит из закрытого меню в основной контент.
  useEffect(() => {
    if (previousPathname.current === pathname) {
      return
    }

    previousPathname.current = pathname
    const main = mainRef.current

    // Страницы шагов сами переводят фокус на свой заголовок — не перебиваем его.
    if (main !== null && main.contains(document.activeElement)) {
      return
    }

    main?.focus()
  }, [pathname])

  return (
    <div className={styles.page}>
      <Header />
      <main ref={mainRef} className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
