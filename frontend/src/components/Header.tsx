import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { ROUTES } from '../routes'
import { CalendarIcon } from './CalendarIcon'
import styles from './Header.module.css'

const NAV_ITEMS = [
  { to: ROUTES.booking, label: 'Записаться' },
  { to: ROUTES.admin, label: 'Предстоящие записи' },
] as const

export function Header() {
  const { pathname } = useLocation()
  const [menuState, setMenuState] = useState({ pathname, isOpen: false })
  const navId = useId()
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Закрываем меню при любом переходе, включая кнопки «назад/вперёд».
  if (menuState.pathname !== pathname) {
    setMenuState({ pathname, isOpen: false })
  }

  const isMenuOpen = menuState.isOpen

  useEffect(() => {
    if (!isMenuOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuState((state) => ({ ...state, isOpen: false }))
        toggleRef.current?.focus()
      }
    }

    function handlePointerDown(event: PointerEvent) {
      if (headerRef.current?.contains(event.target as Node)) {
        return
      }

      setMenuState((state) => ({ ...state, isOpen: false }))
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isMenuOpen])

  function closeMenu() {
    setMenuState((state) => ({ ...state, isOpen: false }))
  }

  function toggleMenu() {
    setMenuState((state) => ({ ...state, isOpen: !state.isOpen }))
  }

  return (
    <header ref={headerRef} className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to={ROUTES.home} onClick={closeMenu}>
          <CalendarIcon className={styles.icon} />
          <span>Календарь звонков</span>
        </Link>

        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={isMenuOpen}
          aria-controls={navId}
          onClick={toggleMenu}
        >
          <span className={styles.toggleBars} aria-hidden="true" />
          <span className={styles.visuallyHidden}>
            {isMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
          </span>
        </button>

        <nav
          id={navId}
          className={styles.nav}
          data-open={isMenuOpen}
          aria-label="Основная навигация"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              className={({ isActive }) =>
                isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
              }
              to={item.to}
              onClick={closeMenu}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
