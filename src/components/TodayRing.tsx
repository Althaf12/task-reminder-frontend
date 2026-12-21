import styles from './TodayRing.module.css'

interface Props {
  done: number
  total: number
}

const R = 20
const CIRC = 2 * Math.PI * R

/** A ring that fills as today's tasks get done, with the count beside it. */
export default function TodayRing({ done, total }: Props) {
  const share = total > 0 ? done / total : 0
  const allDone = total > 0 && done === total
  const label =
    total === 0 ? 'Nothing due today' : allDone ? 'All done for today' : `${done} of ${total} done today`

  return (
    <div className={`${styles.wrap} ${allDone ? styles.allDone : ''}`} role="img" aria-label={label}>
      <svg className={styles.ring} width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
        <circle className={styles.track} cx="26" cy="26" r={R} />
        <circle
          className={styles.fill}
          cx="26"
          cy="26"
          r={R}
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - share)}
        />
      </svg>
      <span className={styles.count} aria-hidden="true">
        {total === 0 ? '–' : `${done}/${total}`}
      </span>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
    </div>
  )
}
