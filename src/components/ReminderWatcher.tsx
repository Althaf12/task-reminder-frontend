import { useEffect, useRef, useState } from 'react'
import { AlarmClock, Bell, Check, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTasks } from '../context/TasksContext'
import { completeTask, dismissReminder, dueReminders, snoozeReminder } from '../tasks/taskService'
import type { DueReminder } from '../tasks/types'
import { formatWhen, snoozeChoices } from '../tasks/time'
import styles from './ReminderWatcher.module.css'

const POLL_MS = 60_000

function describe(r: DueReminder): string {
  const when = r.task.dueAt ? `Due ${formatWhen(r.task.dueAt)}` : `Reminder ${formatWhen(r.remindAt)}`
  return r.task.category ? `${r.task.category} · ${when}` : when
}

/** Reminders of one category sit together, A to Z, those without one last. */
function byCategory(list: DueReminder[]): DueReminder[] {
  const key = (r: DueReminder) => r.task.category ?? '\uffff'
  return [...list].sort((a, b) => key(a).localeCompare(key(b), undefined, { sensitivity: 'base' }))
}

/**
 * Checks for due reminders every minute while the app is open and shows them in the corner, plus a
 * system notification when the browser allows it. What it shows counts as delivered; reminders it never
 * shows (the app was closed) are emailed by the backend.
 */
export default function ReminderWatcher() {
  const { isGuest, isAuthChecked } = useAuth()
  const { version, changed } = useTasks()
  const [due, setDue] = useState<DueReminder[]>([])
  const [snoozing, setSnoozing] = useState<string | null>(null)
  const notified = useRef(new Set<string>())
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    'Notification' in window ? Notification.permission : 'unsupported',
  )

  useEffect(() => {
    if (!isAuthChecked || isGuest) return
    let cancelled = false
    const check = async () => {
      try {
        const list = await dueReminders()
        if (cancelled) return
        setDue(byCategory(list))
        for (const r of list) {
          if (notified.current.has(r.id)) continue
          notified.current.add(r.id)
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(r.task.title, { body: describe(r), tag: r.id })
          }
        }
      } catch {
        // Offline or signed out: try again on the next tick
      }
    }
    void check()
    const timer = setInterval(check, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [isAuthChecked, isGuest, version])

  if (isGuest || due.length === 0) return null

  const snooze = async (reminder: DueReminder, until: Date) => {
    setSnoozing(null)
    setDue((list) => list.filter((r) => r.id !== reminder.id))
    try {
      await snoozeReminder(reminder.id, until)
    } finally {
      changed()
    }
  }

  const act = async (reminder: DueReminder, action: 'done' | 'dismiss') => {
    // Done closes every reminder of the task; dismiss closes this one
    setDue((list) => list.filter((r) => (action === 'done' ? r.task.id !== reminder.task.id : r.id !== reminder.id)))
    try {
      await (action === 'done' ? completeTask(reminder.task.id) : dismissReminder(reminder.id))
    } finally {
      changed()
    }
  }

  return (
    <div className={styles.stack} role="region" aria-label="Reminders">
      {due.slice(0, 3).map((t) => (
        <div key={t.id} className={styles.card} role="alert">
          <Bell size={18} strokeWidth={1.5} className={styles.bell} />
          <div className={styles.text}>
            <strong>{t.task.title}</strong>
            <span>{describe(t)}</span>
          </div>
          <button className={styles.btn} onClick={() => act(t, 'done')} title="Mark as done" aria-label="Mark as done">
            <Check size={16} strokeWidth={1.5} />
          </button>
          <button
            className={styles.btn}
            onClick={() => setSnoozing((s) => (s === t.id ? null : t.id))}
            title="Snooze"
            aria-label="Snooze"
            aria-expanded={snoozing === t.id}
          >
            <AlarmClock size={16} strokeWidth={1.5} />
          </button>
          <button className={styles.btn} onClick={() => act(t, 'dismiss')} title="Dismiss" aria-label="Dismiss">
            <X size={16} strokeWidth={1.5} />
          </button>
          {snoozing === t.id && (
            <div className={styles.snooze} role="group" aria-label="Snooze until">
              {snoozeChoices().map((c) => (
                <button key={c.label} className={styles.snoozeBtn} onClick={() => snooze(t, c.until)}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {due.length > 3 && <div className={styles.more}>{due.length - 3} more due</div>}
      {permission === 'default' && (
        <button
          className={styles.enable}
          onClick={() => Notification.requestPermission().then(setPermission)}
        >
          Show reminders as notifications
        </button>
      )}
    </div>
  )
}
