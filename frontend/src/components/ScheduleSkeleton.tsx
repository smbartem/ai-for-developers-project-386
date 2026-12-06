import styles from './ScheduleSkeleton.module.css'

interface ScheduleSkeletonProps {
  lines?: number
}

export function ScheduleSkeleton({ lines = 6 }: ScheduleSkeletonProps) {
  return (
    <div className={styles.skeleton} data-skeleton="schedule" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className={styles.line} />
      ))}
    </div>
  )
}
