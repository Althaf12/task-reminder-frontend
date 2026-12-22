import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarDays, Flame, UsersRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTasks } from '../context/TasksContext'
import QuickAdd from '../components/QuickAdd'
import TaskList from '../components/TaskList'
import TodayRing from '../components/TodayRing'
import PlannerPreview from './PlannerPreview'
import { getStats, listTasks } from '../tasks/taskService'
import { todayProgress } from '../tasks/groups'
import type { Task } from '../tasks/types'
import styles from './Page.module.css'

const facts = [
  { icon: CalendarDays, title: 'Sorted by day', text: 'Overdue, today, tomorrow and later, at a glance' },
  { icon: Bell, title: 'Reminders', text: 'A nudge at each time you choose, by email if the app is closed' },
  { icon: UsersRound, title: 'Shared lists', text: 'Plan with your household and give tasks to each other' },
]

function todayHeading(): string {
  return new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function Tasks() {
  const { isGuest, isAuthChecked, handleLogin } = useAuth()
  const { version } = useTasks()
  const [open, setOpen] = useState<Task[] | null>(null)
  const [done, setDone] = useState<Task[] | null>(null)
  const [streak, setStreak] = useState<number | null>(null)

  // Finished tasks only feed today's ring; the open ones come from the list below
  useEffect(() => {
    if (isGuest || !isAuthChecked) return
    let live = true
    listTasks('DONE')
      .then((list) => live && setDone(list))
      .catch(() => live && setDone([]))
    return () => {
      live = false
    }
  }, [isGuest, isAuthChecked, version])

  useEffect(() => {
    if (isGuest || !isAuthChecked) return
    let live = true
    getStats()
      .then((s) => live && setStreak(s.streak))
      .catch(() => live && setStreak(null))
    return () => {
      live = false
    }
  }, [isGuest, isAuthChecked, version])

  if (!isAuthChecked) return <main className={styles.main} />

  if (isGuest) {
    return (
      <main className={`${styles.main} ${styles.guest}`}>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <h1>Plan your day, and get a nudge when it matters</h1>
            <p>
              Write down what needs doing and give it a time. Today, tomorrow and later sit in their own places,
              and a reminder pops up when each one comes round.
            </p>
            <button className={styles.cta} onClick={handleLogin}>
              Sign in to plan your day
            </button>
          </div>
          <PlannerPreview />
        </section>
        <section className={styles.facts}>
          {facts.map((f) => (
            <div key={f.title} className={styles.fact}>
              <span className={styles.factIcon}>
                <f.icon size={18} strokeWidth={1.75} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </section>
      </main>
    )
  }

  const progress = open && done ? todayProgress(open, done) : null

  return (
    <main className={styles.main}>
      <header className={styles.dayHead}>
        <div>
          <h1 className={styles.date}>{todayHeading()}</h1>
          <p className={styles.sub}>
            {open === null ? '\u00a0' : open.length === 0 ? 'Your list is clear' : `${open.length} open task${open.length === 1 ? '' : 's'}`}
          </p>
          {streak !== null && streak > 0 && (
            <Link to="/review" className={styles.streakChip} title="Your week">
              <Flame size={14} strokeWidth={1.75} aria-hidden="true" />
              {streak} day{streak === 1 ? '' : 's'} in a row
            </Link>
          )}
        </div>
        {progress && <TodayRing done={progress.done} total={progress.total} />}
      </header>
      <QuickAdd />
      <TaskList status="OPEN" empty="Nothing to do. Add a task above and give it a time" onLoaded={setOpen} />
    </main>
  )
}
