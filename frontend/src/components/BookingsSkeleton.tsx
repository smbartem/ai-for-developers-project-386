import styles from './BookingsSkeleton.module.css'

export function BookingsSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={styles.card} data-skeleton="booking-card">
          <span className={styles.title} />
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.lineShort} />
        </div>
      ))}
    </div>
  )
}
