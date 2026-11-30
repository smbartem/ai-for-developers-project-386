import { Link } from 'react-router'
import { ROUTES } from '../routes'
import styles from './HomePage.module.css'

const FEATURES = [
  'Выбор типа встречи и удобного времени.',
  'Быстрая запись с подтверждением и дополнительными заметками.',
  'Управление типами встреч и просмотр предстоящих записей в админке.',
]

export function HomePage() {
  return (
    <section className={styles.hero}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>Быстрая запись на звонок</p>
        <h1 className={styles.title}>Календарь звонков</h1>
        <p className={styles.lead}>
          Запишитесь на встречу за минуту: выберите тип встречи и удобное время.
        </p>
        <Link className={styles.cta} to={ROUTES.booking}>
          Записаться
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <aside className={styles.features}>
        <h2 className={styles.featuresTitle}>Возможности</h2>
        <ul className={styles.featuresList}>
          {FEATURES.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </aside>
    </section>
  )
}
