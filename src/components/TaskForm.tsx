import { useState, type FormEvent } from 'react'
import type { Priority, Task, TaskInput } from '../tasks/types'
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

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
]

export default function TaskForm({ task, submitLabel, onSubmit, onCancel, compact = false }: Props) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'MEDIUM')
  const [dueAt, setDueAt] = useState(toLocalInput(task?.dueAt ?? null))
  const [remindAt, setRemindAt] = useState(toLocalInput(task?.remindAt ?? null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const expanded = !compact || title.length > 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        title: title.trim(),
        notes: notes.trim() || null,
        priority,
        dueAt: fromLocalInput(dueAt),
        remindAt: fromLocalInput(remindAt),
      })
      if (!task) {
        setTitle('')
        setNotes('')
        setPriority('MEDIUM')
        setDueAt('')
        setRemindAt('')
      }
    } catch (err) {
      setError((err as Error).message || 'Could not save the task')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <input
        className={styles.title}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={task ? 'Title' : 'Add a task'}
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
              <span>Remind me</span>
              <input type="datetime-local" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} />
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
