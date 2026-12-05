import styles from './ScheduleSkeleton.module.css'

interface ScheduleSkeletonProps {
  lines?: number
  /** Подсказка для тестов и отладки: какой блок расписания скелетонизируется. */
  kind: 'calendar' | 'slots'
}

export function ScheduleSkeleton({ lines = 6, kind }: ScheduleSkeletonProps) {
  return (
    <div className={styles.skeleton} data-skeleton={kind} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className={styles.line} />
      ))}
    </div>
  )
}
