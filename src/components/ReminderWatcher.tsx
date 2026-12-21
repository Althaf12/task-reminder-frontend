import { useEffect, useRef, useState } from 'react'
import { Bell, Check, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTasks } from '../context/TasksContext'
import { completeTask, dismissReminder, dueReminders } from '../tasks/taskService'
import type { Task } from '../tasks/types'
import { formatWhen } from '../tasks/time'
import styles from './ReminderWatcher.module.css'

const POLL_MS = 60_000

/**
 * Checks for due reminders every minute while the app is open and shows them in the corner, plus a
 * system notification when the browser allows it. Reminders while the app is closed come later.
 */
export default function ReminderWatcher() {
  const { isGuest, isAuthChecked } = useAuth()
  const { version, changed } = useTasks()
  const [due, setDue] = useState<Task[]>([])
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
        setDue(list)
        for (const t of list) {
          const key = `${t.id}:${t.remindAt}`
          if (notified.current.has(key)) continue
          notified.current.add(key)
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(t.title, { body: t.dueAt ? `Due ${formatWhen(t.dueAt)}` : 'Reminder', tag: key })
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

  const act = async (task: Task, action: 'done' | 'dismiss') => {
    setDue((list) => list.filter((t) => t.id !== task.id))
    try {
      await (action === 'done' ? completeTask(task.id) : dismissReminder(task.id))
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
            <strong>{t.title}</strong>
            <span>{t.dueAt ? `Due ${formatWhen(t.dueAt)}` : `Reminder ${formatWhen(t.remindAt!)}`}</span>
          </div>
          <button className={styles.btn} onClick={() => act(t, 'done')} title="Mark as done" aria-label="Mark as done">
            <Check size={16} strokeWidth={1.5} />
          </button>
          <button className={styles.btn} onClick={() => act(t, 'dismiss')} title="Dismiss" aria-label="Dismiss">
            <X size={16} strokeWidth={1.5} />
          </button>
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
