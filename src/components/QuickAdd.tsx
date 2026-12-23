import { useMemo, useState, type FormEvent } from 'react'
import { Calendar, Flag, Mic, Plus, Repeat as RepeatIcon, SlidersHorizontal, Tag } from 'lucide-react'
import { useTasks } from '../context/TasksContext'
import { parseQuickAdd, type QuickChip } from '../tasks/quickAdd'
import { createTask } from '../tasks/taskService'
import SpeakTask from '../voice/SpeakTask'
import Dialog from './Dialog'
import TaskForm, { type TaskDraft } from './TaskForm'
import styles from './QuickAdd.module.css'

const CHIP_ICON: Record<QuickChip['kind'], typeof Calendar> = {
  when: Calendar,
  repeat: RepeatIcon,
  category: Tag,
  priority: Flag,
}

interface Props {
  /** New tasks go on this shared list */
  listId?: string | null
}

/**
 * One line to add a task, read as it is typed: "Pay rent every 1st 9am #home !high" sets the date, the repeat,
 * the category and the priority, shown as chips under the line. Enter adds it; the microphone takes a spoken task;
 * More opens the full form.
 */
export default function QuickAdd({ listId = null }: Props) {
  const { changed } = useTasks()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const parsed = useMemo(() => (text.trim() ? parseQuickAdd(text) : null), [text])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!parsed || busy) return
    setBusy(true)
    setError(null)
    try {
      await createTask({
        title: parsed.title,
        dueAt: parsed.dueAt?.toISOString() ?? null,
        category: parsed.category,
        priority: parsed.priority ?? 'MEDIUM',
        repeat: parsed.repeat,
        listId,
      })
      setText('')
      changed()
    } catch (err) {
      setError((err as Error).message || 'Could not add the task')
    } finally {
      setBusy(false)
    }
  }

  const openDetails = () =>
    setDraft(
      parsed
        ? {
            title: parsed.title,
            dueAt: parsed.dueAt?.toISOString() ?? null,
            category: parsed.category,
            priority: parsed.priority,
            repeat: parsed.repeat,
          }
        : {},
    )

  return (
    <>
      <form className={styles.bar} onSubmit={submit}>
        <Plus className={styles.icon} size={20} strokeWidth={2} aria-hidden="true" />
        <input
          className={styles.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a task, like Call mum tomorrow 6pm #family"
          maxLength={300}
          aria-label="Add a task"
          aria-describedby="quick-add-help"
        />
        <button type="button" className={`${styles.more} ${styles.speak}`} onClick={() => setSpeaking(true)} title="Speak a task" aria-label="Speak a task">
          <Mic size={18} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.more} onClick={openDetails} title="More options" aria-label="More options">
          <SlidersHorizontal size={18} strokeWidth={1.5} />
        </button>
      </form>
      {parsed && (
        <div className={styles.below} id="quick-add-help" aria-live="polite">
          {parsed.chips.map((c) => {
            const Icon = CHIP_ICON[c.kind]
            return (
              <span key={c.kind} className={`${styles.chip} ${styles[c.kind]}`}>
                <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
                {c.label}
              </span>
            )
          })}
          <span className={styles.enter}>
            {busy ? 'Adding…' : (
              <>
                <kbd>Enter</kbd> to add
              </>
            )}
          </span>
        </div>
      )}
      {!parsed && (
        <p className={styles.help} id="quick-add-help">
          Type a day and time, <b>every</b> to repeat, <b>#</b> for a category and <b>!high</b> for priority
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {speaking && <SpeakTask listId={listId} onAdded={changed} onClose={() => setSpeaking(false)} />}
      {draft && (
        <Dialog title="New task" onClose={() => setDraft(null)}>
          <TaskForm
            draft={draft}
            defaultListId={listId}
            submitLabel="Add task"
            onCancel={() => setDraft(null)}
            onSubmit={async (input) => {
              await createTask(input)
              setDraft(null)
              setText('')
              changed()
            }}
          />
        </Dialog>
      )}
    </>
  )
}
