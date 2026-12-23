import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import Dialog from '../components/Dialog'
import TaskForm from '../components/TaskForm'
import { useLists } from '../context/ListsContext'
import { describeRepeat } from '../tasks/recurrence'
import { createTask, listCategories } from '../tasks/taskService'
import { formatWhen, fromLocalInput, toLocalInput } from '../tasks/time'
import { MAX_CATEGORY, type Priority, type TaskInput } from '../tasks/types'
import { amendTask, parseSpokenTasks, type SpokenTask } from './spokenTask'
import { useSpeech } from './useSpeech'
import VoicePanel from './VoicePanel'
import styles from './SpeakTask.module.css'

interface Props {
  /** New tasks go on this shared list unless another is named */
  listId?: string | null
  onAdded(): void
  onClose(): void
}

type Row = SpokenTask & { key: number }

let nextKey = 1

const toInput = (task: SpokenTask, listId: string | null): TaskInput => ({
  title: task.title.trim(),
  notes: task.notes.trim() || null,
  dueAt: task.dueAt?.toISOString() ?? null,
  category: task.category?.trim() || null,
  priority: task.priority ?? 'MEDIUM',
  repeat: task.repeat,
  reminders: task.reminders.map((r) => r.toISOString()),
  listId: task.listId ?? listId,
})

/** Say a task, check what was understood, add it. The sentence is read by the rules in spokenTask.ts, on this device. */
export default function SpeakTask({ listId = null, onAdded, onClose }: Props) {
  const { lists } = useLists()
  const [categories, setCategories] = useState<string[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [said, setSaid] = useState<string | null>(null)
  const [missed, setMissed] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    listCategories()
      .then((found) => live && setCategories(found))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const hear = useCallback(
    (text: string) => {
      setSaid(text)
      setError(null)
      const context = { categories, lists }
      const last = rows.find((r) => !r.title) ?? rows[rows.length - 1]
      const amended = last && amendTask(last, text, context)
      if (last && amended) {
        setMissed(false)
        setRows(rows.map((r) => (r.key === last.key ? { ...amended, key: r.key } : r)))
        return
      }
      const found = parseSpokenTasks(text, context)
      setMissed(!found.length)
      setRows([...rows, ...found.map((t) => ({ ...t, key: nextKey++ }))])
    },
    [rows, categories, lists],
  )

  const speech = useSpeech(hear)
  const { status, start } = speech
  // The dialog was opened with the microphone button, so start at once where nothing needs asking first
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (opened || status === 'checking') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, when the check for a microphone is back
    setOpened(true)
    // Safari opens the microphone only soon after a tap; if that has passed, the user taps once more
    if (status === 'idle' && navigator.userActivation?.isActive !== false) start()
  }, [opened, status, start])

  const change = (key: number, changes: Partial<SpokenTask>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...changes } : r)))
  const untitled = rows.find((r) => !r.title.trim())

  const addAll = async () => {
    if (!rows.length || untitled || busy) return
    setBusy(true)
    setError(null)
    // One at a time, so a failure leaves only the ones not yet added
    let left = rows
    try {
      for (const row of rows) {
        await createTask(toInput(row, listId))
        left = left.filter((r) => r.key !== row.key)
      }
      onAdded()
      onClose()
    } catch (err) {
      if (left.length < rows.length) onAdded()
      setRows(left)
      setError((err as Error).message || 'Could not add the task')
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <Dialog title="New task" onClose={() => setEditing(null)}>
        <TaskForm
          draft={{ ...editing, dueAt: editing.dueAt?.toISOString() ?? null, reminders: editing.reminders.map((r) => r.toISOString()) }}
          defaultListId={editing.listId ?? listId}
          submitLabel="Add task"
          onCancel={() => setEditing(null)}
          onSubmit={async (input) => {
            await createTask(input)
            onAdded()
            const left = rows.filter((r) => r.key !== editing.key)
            setRows(left)
            setEditing(null)
            if (!left.length) onClose()
          }}
        />
      </Dialog>
    )
  }

  const prompt = untitled
    ? 'What is the task?'
    : missed
      ? 'That was not clear. Try “Call mum tomorrow at 6 pm”.'
      : rows.length
        ? rows[rows.length - 1].dueAt
          ? 'Say another task, or a change such as “make it Friday”.'
          : 'When is it due? Say a day and time, or leave it without one.'
        : 'Say what needs doing, and when.'

  return (
    <Dialog title="Speak a task" onClose={onClose}>
      <div className={styles.body}>
        <VoicePanel
          speech={speech}
          prompt={prompt}
          asking={!!untitled}
          onSay={hear}
          examples={
            !rows.length && (
              <>
                <span>“Add a task called pay rent, category home, due Friday 9 pm”</span>
                <span>“Remind me to call mum tomorrow at 6”</span>
              </>
            )
          }
        />
        {said && <p className={styles.said}>Heard: “{said}”</p>}

        {rows.map((row) => (
          <div key={row.key} className={styles.task}>
            <div className={styles.top}>
              <input
                className={styles.title}
                value={row.title}
                onChange={(e) => change(row.key, { title: e.target.value })}
                placeholder="What is the task?"
                maxLength={200}
                aria-label="Title"
                aria-invalid={!row.title.trim()}
              />
              <button type="button" className={styles.remove} onClick={() => setRows(rows.filter((r) => r.key !== row.key))} aria-label="Remove this task" title="Remove">
                <Trash2 size={16} strokeWidth={1.5} />
              </button>
            </div>
            <div className={styles.fields}>
              <label>
                <span>Due</span>
                <input
                  type="datetime-local"
                  value={toLocalInput(row.dueAt?.toISOString() ?? null)}
                  onChange={(e) => {
                    const iso = fromLocalInput(e.target.value)
                    change(row.key, { dueAt: iso ? new Date(iso) : null, ...(iso ? {} : { repeat: null }) })
                  }}
                />
              </label>
              <label>
                <span>Category</span>
                <input value={row.category ?? ''} onChange={(e) => change(row.key, { category: e.target.value || null })} placeholder="None" maxLength={MAX_CATEGORY} list="voice-categories" autoComplete="off" />
              </label>
              <label>
                <span>Priority</span>
                <select value={row.priority ?? 'MEDIUM'} onChange={(e) => change(row.key, { priority: e.target.value as Priority })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Normal</option>
                  <option value="HIGH">High</option>
                </select>
              </label>
            </div>
            {(row.repeat || row.reminders.length > 0 || row.listId) && (
              <p className={styles.extra}>
                {[
                  row.repeat && describeRepeat(row.repeat),
                  ...row.reminders.map((r) => `Reminder ${formatWhen(r.toISOString())}`),
                  row.listId && `On ${lists.find((l) => l.id === row.listId)?.name}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            {row.notes && (
              <label className={styles.notes}>
                <span>Notes</span>
                <textarea value={row.notes} onChange={(e) => change(row.key, { notes: e.target.value })} rows={2} maxLength={2000} />
              </label>
            )}
            <button type="button" className={styles.more} onClick={() => setEditing(row)} disabled={!row.title.trim()}>
              More options
            </button>
          </div>
        ))}
        <datalist id="voice-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose}>
            Cancel
          </button>
          {rows.length > 0 && (
            <button type="button" className={styles.primary} onClick={addAll} disabled={busy || !!untitled}>
              {busy ? 'Adding…' : rows.length === 1 ? 'Add task' : `Add ${rows.length} tasks`}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
