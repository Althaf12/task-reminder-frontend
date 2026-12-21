import { useState } from 'react'
import { Bell } from 'lucide-react'
import TodayRing from '../components/TodayRing'
import styles from './PlannerPreview.module.css'

interface DemoTask {
  id: number
  title: string
  when: string
  day: 'Today' | 'Tomorrow'
  reminder?: string
}

const DEMO: DemoTask[] = [
  { id: 1, title: 'Pay the electricity bill', when: '12:00', day: 'Today' },
  { id: 2, title: 'Call the dentist about Friday', when: '14:30', day: 'Today', reminder: '14:00' },
  { id: 3, title: 'Pick up the dry cleaning', when: '18:00', day: 'Today' },
  { id: 4, title: 'Book train tickets for the weekend', when: '09:00', day: 'Tomorrow', reminder: '08:30' },
]

/** A working miniature of the planner for signed-out visitors: the checks can be ticked. */
export default function PlannerPreview() {
  const [done, setDone] = useState<Set<number>>(() => new Set([1]))
  const today = DEMO.filter((t) => t.day === 'Today')
  const doneToday = today.filter((t) => done.has(t.id)).length

  const toggle = (id: number) =>
    setDone((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className={styles.planner} aria-label="Example day in Task Reminder">
      <div className={styles.head}>
        <strong>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
        <TodayRing done={doneToday} total={today.length} />
      </div>
      {(['Today', 'Tomorrow'] as const).map((day) => (
        <div key={day} className={`${styles.group} ${day === 'Today' ? styles.today : ''}`}>
          <span className={styles.day}>{day}</span>
          <ul className={styles.list}>
            {DEMO.filter((t) => t.day === day).map((t) => {
              const isDone = done.has(t.id)
              return (
                <li key={t.id} className={`${styles.row} ${isDone ? styles.done : ''}`}>
                  <button
                    className={styles.check}
                    onClick={() => toggle(t.id)}
                    aria-pressed={isDone}
                    aria-label={isDone ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" pathLength={1} />
                    </svg>
                  </button>
                  <span className={styles.title}>{t.title}</span>
                  <span className={styles.when}>
                    {t.reminder && !isDone && <Bell size={13} strokeWidth={1.75} aria-label={`Reminder at ${t.reminder}`} />}
                    {t.when}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
