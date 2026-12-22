import { useEffect, useId, useState, type FormEvent } from 'react'
import { Bell, Link2, Plus, X } from 'lucide-react'
import { listCategories, listTasks } from '../tasks/taskService'
import { MAX_CATEGORY, MAX_REMINDERS, type Dependency, type Priority, type Task, type TaskInput } from '../tasks/types'
import { fromLocalInput, toLocalInput } from '../tasks/time'
import styles from './TaskForm.module.css'

interface Props {
  task?: Task
  submitLabel: string
  onSubmit: (input: TaskInput) => Promise<void>
  onCancel?: () => void
  /** Show only the title until the user starts typing (the quick-add bar) */
  compact?: boolean
}

/** A reminder row: the saved time (if any) and what the input shows. */
interface ReminderRow {
  key: number
  saved: string | null
  local: string
}

let nextKey = 1

function rowsOf(task?: Task): ReminderRow[] {
  return (task?.reminders ?? []).map((r) => ({ key: nextKey++, saved: r.remindAt, local: toLocalInput(r.remindAt) }))
}

/** An unchanged row sends back its exact saved time, so a dismissed reminder stays dismissed. */
function reminderTimes(rows: ReminderRow[]): string[] {
  const times = rows
    .filter((r) => r.local)
    .map((r) => (r.saved && toLocalInput(r.saved) === r.local ? r.saved : fromLocalInput(r.local)!))
  return [...new Set(times)]
}

/** An hour before the due time if that is still ahead, otherwise an hour from now, on the minute. */
function suggestReminder(dueLocal: string): string {
  const hour = 3_600_000
  const due = dueLocal ? new Date(dueLocal).getTime() - hour : 0
  const at = new Date(due > Date.now() ? due : Date.now() + hour)
  at.setSeconds(0, 0)
  return toLocalInput(at.toISOString())
}

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
]

export default function TaskForm({ task, submitLabel, onSubmit, onCancel, compact = false }: Props) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [category, setCategory] = useState(task?.category ?? '')
  const [categories, setCategories] = useState<string[]>([])
  const [dependsOn, setDependsOn] = useState<Dependency[]>(task?.dependsOn ?? [])
  const [openTasks, setOpenTasks] = useState<Dependency[]>([])
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'MEDIUM')
  const [dueAt, setDueAt] = useState(toLocalInput(task?.dueAt ?? null))
  const [reminders, setReminders] = useState<ReminderRow[]>(() => rowsOf(task))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const expanded = !compact || title.length > 0
  const categoryList = useId()

  // The user's categories, offered as suggestions; any new name is fine too
  useEffect(() => {
    if (!expanded) return
    let cancelled = false
    listCategories()
      .then((list) => !cancelled && setCategories(list))
      .catch(() => {})
    // Open tasks it could wait on
    listTasks('OPEN')
      .then((list) => !cancelled && setOpenTasks(list.map(({ id, title, status }) => ({ id, title, status }))))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [expanded])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        title: title.trim(),
        notes: notes.trim() || null,
        category: category.trim() || null,
        dependsOn: dependsOn.map((d) => d.id),
        priority,
        dueAt: fromLocalInput(dueAt),
        reminders: reminderTimes(reminders),
      })
      if (!task) {
        setTitle('')
        setNotes('')
        setCategory('')
        setDependsOn([])
        setPriority('MEDIUM')
        setDueAt('')
        setReminders([])
      }
    } catch (err) {
      setError((err as Error).message || 'Could not save the task')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className={`${styles.form} ${compact ? styles.quick : ''} ${compact && expanded ? styles.quickOpen : ''}`}
      onSubmit={submit}
    >
      {compact && <Plus className={styles.quickIcon} size={20} strokeWidth={2} aria-hidden="true" />}
      <input
        className={styles.title}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={task ? 'Title' : compact ? 'What needs doing?' : 'Add a task'}
        maxLength={200}
        aria-label="Title"
        autoFocus={!compact}
      />
      {expanded && (
        <>
          <textarea
            className={styles.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes"
            maxLength={2000}
            rows={2}
            aria-label="Notes"
          />
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Due</span>
              <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </label>
            <label className={styles.field}>
              <span>Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={styles.field}>
            <span>Category</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Household, Office, anything"
              maxLength={MAX_CATEGORY}
              list={categoryList}
              autoComplete="off"
            />
            <datalist id={categoryList}>
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <div className={styles.reminders}>
            <span className={styles.label}>Waiting on</span>
            {dependsOn.map((d) => (
              <div key={d.id} className={styles.reminder}>
                <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className={`${styles.waitTitle} ${d.status === 'DONE' ? styles.waitDone : ''}`}>{d.title}</span>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => setDependsOn((list) => list.filter((x) => x.id !== d.id))}
                  aria-label={`Stop waiting on ${d.title}`}
                  title="Remove"
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
            ))}
            {(() => {
              const choices = openTasks.filter((t) => t.id !== task?.id && !dependsOn.some((d) => d.id === t.id))
              return choices.length > 0 ? (
                <select
                  className={styles.waitPick}
                  value=""
                  aria-label="Add a task it waits on"
                  onChange={(e) => {
                    const picked = choices.find((t) => t.id === e.target.value)
                    if (picked) setDependsOn((list) => [...list, picked])
                  }}
                >
                  <option value="">{dependsOn.length ? 'Add another task' : 'Pick a task this one waits on'}</option>
                  {choices.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              ) : (
                !dependsOn.length && <span className={styles.hint}>No other open tasks to wait on</span>
              )
            })()}
          </div>
          <div className={styles.reminders}>
            <span className={styles.label}>Reminders</span>
            {reminders.map((r, i) => (
              <div key={r.key} className={styles.reminder}>
                <Bell size={16} strokeWidth={1.5} aria-hidden="true" />
                <input
                  type="datetime-local"
                  value={r.local}
                  aria-label={`Reminder ${i + 1}`}
                  onChange={(e) =>
                    setReminders((list) => list.map((x) => (x.key === r.key ? { ...x, local: e.target.value } : x)))
                  }
                />
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => setReminders((list) => list.filter((x) => x.key !== r.key))}
                  aria-label={`Remove reminder ${i + 1}`}
                  title="Remove"
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
            ))}
            {reminders.length < MAX_REMINDERS && (
              <button
                type="button"
                className={styles.add}
                onClick={() =>
                  setReminders((list) => [...list, { key: nextKey++, saved: null, local: suggestReminder(dueAt) }])
                }
              >
                <Plus size={16} strokeWidth={1.5} />
                Add reminder
              </button>
            )}
          </div>
          {error && <p className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            {onCancel && (
              <button type="button" className={styles.secondary} onClick={onCancel}>
                Cancel
              </button>
            )}
            <button type="submit" className={styles.primary} disabled={busy || !title.trim()}>
              {busy ? 'Saving…' : submitLabel}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
