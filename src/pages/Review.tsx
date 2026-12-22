import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Table2 } from 'lucide-react'
import { useTasks } from '../context/TasksContext'
import { getStats } from '../tasks/taskService'
import { formatWhen } from '../tasks/time'
import type { Stats } from '../tasks/types'
import styles from './Page.module.css'
import r from './Review.module.css'

/** "2026-12-21" as a local date */
const localDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const dayName = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short' })
const longDay = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** How this week went against last week, in words */
function compared(done: number, last: number): string {
  if (done === last) return last === 0 ? 'Nothing finished last week either' : 'Same as last week'
  const diff = Math.abs(done - last)
  return `${diff} ${done > last ? 'more' : 'fewer'} than last week`
}

/** The streak, and how the week (Monday to Sunday) has gone so far. */
export default function Review() {
  const { version } = useTasks()
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    getStats()
      .then((s) => live && (setStats(s), setError(null)))
      .catch((err: Error) => live && setError(err.message || 'Could not load your week'))
    return () => {
      live = false
    }
  }, [version])

  const days = useMemo(() => (stats ? stats.week.days.map((d) => ({ date: localDate(d.date), done: d.done })) : []), [stats])
  const todayKey = new Date().toDateString()
  const top = Math.max(1, ...days.map((d) => d.done))
  const best = days.reduce((b, d, i) => (d.done > (days[b]?.done ?? 0) ? i : b), 0)
  const categories = stats?.week.categories ?? []
  const topCategory = Math.max(1, ...categories.map((c) => c.done))

  if (error) {
    return (
      <main className={styles.main}>
        <h1 className={styles.heading}>Your week</h1>
        <p className={r.error}>{error}</p>
      </main>
    )
  }
  if (!stats) return <main className={styles.main} aria-busy="true" />

  const weekStart = localDate(stats.week.start)
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6)
  const range = `${weekStart.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} to ${weekEnd.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`

  return (
    <main className={styles.main}>
      <div>
        <h1 className={styles.heading}>Your week</h1>
        <p className={styles.sub}>{range}</p>
      </div>

      <section className={r.streak} aria-label="Streak">
        <Flame size={28} strokeWidth={1.5} className={`${r.flame} ${stats.streak > 0 ? r.lit : ''}`} aria-hidden="true" />
        <div>
          <p className={r.streakNum}>{plural(stats.streak, 'day')}</p>
          <p className={r.streakText}>
            {stats.streak === 0
              ? 'Finish a task today to start a streak'
              : stats.doneToday > 0
                ? 'in a row with something done, today included'
                : 'in a row. Finish something today to keep it going'}
          </p>
        </div>
        <p className={r.bestStreak}>Best {plural(stats.bestStreak, 'day')}</p>
      </section>

      <div className={r.tiles}>
        <div className={r.tile}>
          <span className={r.tileLabel}>Done this week</span>
          <span className={r.tileNum}>{stats.week.done}</span>
          <span className={r.tileNote}>{compared(stats.week.done, stats.week.lastWeekDone)}</span>
        </div>
        <div className={r.tile}>
          <span className={r.tileLabel}>Added this week</span>
          <span className={r.tileNum}>{stats.week.added}</span>
          <span className={r.tileNote}>New tasks, on your own and shared lists</span>
        </div>
        <div className={r.tile}>
          <span className={r.tileLabel}>Overdue now</span>
          <span className={r.tileNum}>{stats.overdue}</span>
          <span className={r.tileNote}>{stats.overdue === 0 ? 'Nothing past its time' : 'Open tasks past their time'}</span>
        </div>
      </div>

      <section className={styles.card} aria-labelledby="chart-head">
        <div className={r.chartHead}>
          <h2 id="chart-head" className={r.sectionHead}>
            Done each day
          </h2>
          <button className={r.tableBtn} onClick={() => setAsTable((t) => !t)} aria-pressed={asTable}>
            <Table2 size={16} strokeWidth={1.5} />
            {asTable ? 'Chart' : 'Table'}
          </button>
        </div>
        {asTable ? (
          <table className={r.table}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Done</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date.toDateString()}>
                  <td>{longDay(d.date)}</td>
                  <td>{d.date > new Date() && d.date.toDateString() !== todayKey ? '—' : d.done}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className={r.chart} role="img" aria-label={days.map((d) => `${dayName(d.date)} ${d.done}`).join(', ')}>
            {days.map((d, i) => {
              const future = d.date > new Date() && d.date.toDateString() !== todayKey
              const today = d.date.toDateString() === todayKey
              const height = d.done === 0 ? 0 : Math.max(6, (d.done / top) * 100)
              return (
                <div
                  key={d.date.toDateString()}
                  className={r.col}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  {hover === i && !future && (
                    <span className={r.tip} role="presentation">
                      <strong>{plural(d.done, 'task')}</strong>
                      <span>{longDay(d.date)}</span>
                    </span>
                  )}
                  <span className={r.value}>{!future && (i === best && d.done > 0) ? d.done : '\u00a0'}</span>
                  <span className={r.track}>
                    {!future && (d.done > 0 ? <span className={r.bar} style={{ height: `${height}%` }} /> : <span className={r.zero} />)}
                  </span>
                  <span className={`${r.day} ${today ? r.today : ''}`}>{today ? 'Today' : dayName(d.date)}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section className={styles.card} aria-labelledby="cat-head">
          <h2 id="cat-head" className={r.sectionHead}>
            Done by category
          </h2>
          <ul className={r.ranks}>
            {categories.map((c) => (
              <li key={c.category ?? ''} className={r.rank}>
                <span className={r.rankName}>{c.category ?? 'No category'}</span>
                <span className={r.rankTrack} aria-hidden="true">
                  <span className={r.rankBar} style={{ width: `${(c.done / topCategory) * 100}%` }} />
                </span>
                <span className={r.rankNum}>{c.done}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats.slipped.length > 0 && (
        <section className={styles.card} aria-labelledby="slip-head">
          <h2 id="slip-head" className={r.sectionHead}>
            Slipped this week
          </h2>
          <p className={r.note}>Due this week and still open. Finish them, or give them a new time</p>
          <ul className={r.slipped}>
            {stats.slipped.map((t) => (
              <li key={t.id}>
                <span>{t.title}</span>
                <span className={r.when}>{t.dueAt ? formatWhen(t.dueAt) : ''}</span>
              </li>
            ))}
          </ul>
          <Link to="/" className={r.link}>
            Go to your tasks
          </Link>
        </section>
      )}

      <Link to="/done" className={r.link}>
        See everything you have finished
      </Link>
    </main>
  )
}
