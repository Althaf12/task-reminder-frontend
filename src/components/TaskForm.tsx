import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Bell, Link2, Plus, X } from 'lucide-react'
import { useLists } from '../context/ListsContext'
import { listCategories, listTasks } from '../tasks/taskService'
import {
  MAX_CATEGORY,
  MAX_CHECKLIST,
  MAX_REMINDERS,
  type Dependency,
  type Priority,
  type Repeat,
  type Task,
  type TaskInput,
} from '../tasks/types'
import { fromLocalInput, toLocalInput } from '../tasks/time'
import { RepeatDetails, RepeatSelect } from './RepeatField'
import styles from './TaskForm.module.css'

/** Values to start a new task with, from the quick-add bar or a spoken task. */
export interface TaskDraft {
  title?: string
  notes?: string | null
  reminders?: string[]
  dueAt?: string | null
  category?: string | null
  priority?: Priority | null
  repeat?: Repeat | null
}

interface Props {
  task?: Task
  draft?: TaskDraft
  /** A new task starts on this shared list */
  defaultListId?: string | null
  submitLabel: string
  onSubmit: (input: TaskInput) => Promise<void>
  onCancel?: () => void
}

/** A reminder row: the saved time (if any) and what the input shows. */
interface ReminderRow {
  key: number
  saved: string | null
  local: string
}

interface StepRow {
  key: number
  id?: string
  title: string
  done: boolean
}

let nextKey = 1

function rowsOf(task?: Task, draft?: TaskDraft): ReminderRow[] {
  const times = task?.reminders.map((r) => r.remindAt) ?? draft?.reminders ?? []
  return times.map((time) => ({ key: nextKey++, saved: time, local: toLocalInput(time) }))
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

export default function TaskForm({ task, draft, defaultListId = null, submitLabel, onSubmit, onCancel }: Props) {
  const { lists, me } = useLists()
  const [title, setTitle] = useState(task?.title ?? draft?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? draft?.notes ?? '')
  const [category, setCategory] = useState(task?.category ?? draft?.category ?? '')
  const [categories, setCategories] = useState<string[]>([])
  const [listId, setListId] = useState<string | null>(task ? task.listId : defaultListId)
  const [assigneeId, setAssigneeId] = useState<string | null>(task?.assigneeId ?? null)
  const [dependsOn, setDependsOn] = useState<Dependency[]>(task?.dependsOn ?? [])
  const [candidates, setCandidates] = useState<Dependency[]>([])
  const [priority, setPriority] = useState<Priority>(task?.priority ?? draft?.priority ?? 'MEDIUM')
  const [dueAt, setDueAt] = useState(toLocalInput(task?.dueAt ?? draft?.dueAt ?? null))
  const [repeat, setRepeat] = useState<Repeat | null>(task?.repeat ?? draft?.repeat ?? null)
  const [customRepeat, setCustomRepeat] = useState(false)
  const [steps, setSteps] = useState<StepRow[]>(() =>
    (task?.checklist ?? []).map((i) => ({ key: nextKey++, id: i.id, title: i.title, done: i.done })),
  )
  const [newStep, setNewStep] = useState('')
  const [reminders, setReminders] = useState<ReminderRow[]>(() => rowsOf(task, draft))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoryList = useId()
  const list = lists.find((l) => l.id === listId)

  useEffect(() => {
    let cancelled = false
    listCategories()
      .then((found) => !cancelled && setCategories(found))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Tasks it could wait on: open tasks in the same place (the same shared list, or the user's private tasks)
  useEffect(() => {
    let cancelled = false
    listTasks('OPEN', listId ?? undefined)
      .then((found) => {
        if (cancelled) return
        const here = found.filter((t) => t.listId === listId && (listId !== null || t.ownerId === me))
        setCandidates(here.map(({ id, title, status }) => ({ id, title, status })))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [listId, me])

  const changeList = (id: string | null) => {
    setListId(id)
    // A task waits only on tasks of its own list, and is given only to that list's members
    setDependsOn([])
    if (!lists.find((l) => l.id === id)?.members.some((m) => m.userId === assigneeId)) setAssigneeId(null)
  }

  const addStep = () => {
    const text = newStep.trim()
    if (!text || steps.length >= MAX_CHECKLIST) return
    setSteps((s) => [...s, { key: nextKey++, title: text, done: false }])
    setNewStep('')
  }

  const onStepKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addStep()
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    if (repeat && !dueAt) {
      setError('A repeating task needs a due date')
      return
    }
    setBusy(true)
    setError(null)
    const pending = newStep.trim()
    try {
      await onSubmit({
        title: title.trim(),
        notes: notes.trim() || null,
        category: category.trim() || null,
        dependsOn: dependsOn.map((d) => d.id),
        priority,
        dueAt: fromLocalInput(dueAt),
        reminders: reminderTimes(reminders),
        repeat,
        checklist: [
          ...steps.filter((s) => s.title.trim()).map((s) => ({ id: s.id, title: s.title.trim(), done: s.done })),
          ...(pending ? [{ title: pending, done: false }] : []),
        ],
        listId,
        assigneeId: listId ? assigneeId : null,
      })
    } catch (err) {
      setError((err as Error).message || 'Could not save the task')
    } finally {
      setBusy(false)
    }
  }

  const choices = candidates.filter((t) => t.id !== task?.id && !dependsOn.some((d) => d.id === t.id))

  return (
    <form className={styles.form} onSubmit={submit}>
      <input
        className={styles.title}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        maxLength={200}
        aria-label="Title"
        autoFocus
      />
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
      <div className={styles.pair}>
        <RepeatSelect value={repeat} onChange={setRepeat} custom={customRepeat} onCustomChange={setCustomRepeat} />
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
      </div>
      {customRepeat && repeat && <RepeatDetails value={repeat} onChange={setRepeat} />}
      {repeat && !dueAt && <span className={styles.hint}>Set a due date: it repeats from there</span>}

      {lists.length > 0 && (
        <div className={styles.pair}>
          <label className={styles.field}>
            <span>List</span>
            <select value={listId ?? ''} onChange={(e) => changeList(e.target.value || null)}>
              <option value="">Just me</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {list && (
            <label className={styles.field}>
              <span>Give to</span>
              <select value={assigneeId ?? ''} onChange={(e) => setAssigneeId(e.target.value || null)}>
                <option value="">Anyone</option>
                {list.members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.userId === me ? `${m.name} (you)` : m.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <div className={styles.reminders}>
        <span className={styles.label}>Checklist</span>
        {steps.map((s, i) => (
          <div key={s.key} className={styles.step}>
            <input
              type="checkbox"
              checked={s.done}
              aria-label={`Step ${i + 1} done`}
              onChange={(e) => setSteps((list) => list.map((x) => (x.key === s.key ? { ...x, done: e.target.checked } : x)))}
            />
            <input
              className={styles.stepText}
              value={s.title}
              maxLength={200}
              aria-label={`Step ${i + 1}`}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              onChange={(e) => setSteps((list) => list.map((x) => (x.key === s.key ? { ...x, title: e.target.value } : x)))}
            />
            <button
              type="button"
              className={styles.remove}
              onClick={() => setSteps((list) => list.filter((x) => x.key !== s.key))}
              aria-label={`Remove step ${i + 1}`}
              title="Remove"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        ))}
        {steps.length < MAX_CHECKLIST && (
          <div className={styles.step}>
            <Plus size={16} strokeWidth={1.5} className={styles.stepPlus} aria-hidden="true" />
            <input
              className={styles.stepText}
              value={newStep}
              maxLength={200}
              placeholder="Add a step"
              aria-label="Add a step"
              onChange={(e) => setNewStep(e.target.value)}
              onKeyDown={onStepKey}
              onBlur={addStep}
            />
          </div>
        )}
      </div>

      <div className={styles.reminders}>
        <span className={styles.label}>Waiting on</span>
        {dependsOn.map((d) => (
          <div key={d.id} className={styles.reminder}>
            <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className={`${styles.waitTitle} ${d.status === 'DONE' ? styles.waitDone : ''}`}>{d.title}</span>
            <button
              type="button"
              className={styles.remove}
              onClick={() => setDependsOn((found) => found.filter((x) => x.id !== d.id))}
              aria-label={`Stop waiting on ${d.title}`}
              title="Remove"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        ))}
        {choices.length > 0 ? (
          <select
            className={styles.waitPick}
            value=""
            aria-label="Add a task it waits on"
            onChange={(e) => {
              const picked = choices.find((t) => t.id === e.target.value)
              if (picked) setDependsOn((found) => [...found, picked])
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
        )}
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
                setReminders((found) => found.map((x) => (x.key === r.key ? { ...x, local: e.target.value } : x)))
              }
            />
            <button
              type="button"
              className={styles.remove}
              onClick={() => setReminders((found) => found.filter((x) => x.key !== r.key))}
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
            onClick={() => setReminders((found) => [...found, { key: nextKey++, saved: null, local: suggestReminder(dueAt) }])}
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
    </form>
  )
}
