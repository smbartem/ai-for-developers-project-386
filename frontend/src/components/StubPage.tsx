import { Link } from 'react-router'
import { ROUTES } from '../routes'
import styles from './StubPage.module.css'

interface StubPageProps {
  badge?: string
  title: string
  description: string
}

export function StubPage({ badge, title, description }: StubPageProps) {
  return (
    <section className={styles.stub}>
      {badge ? <p className={styles.badge}>{badge}</p> : null}
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.description}>{description}</p>
      <Link className={styles.back} to={ROUTES.home}>
        <span aria-hidden="true">←</span> На главную
      </Link>
    </section>
  )
}
