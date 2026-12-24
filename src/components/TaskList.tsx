import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTasks } from '../context/TasksContext'
import { completeTask, deleteTask, listTasks, reopenTask, toggleChecklistItem, updateTask } from '../tasks/taskService'
import { loadCollapsed, saveCollapsed, toggled } from '../tasks/collapsed'
import { groupByCategory, groupOpenTasks, usesCategories } from '../tasks/groups'
import { waitingOn, type Task, type TaskStatus } from '../tasks/types'
import Dialog from './Dialog'
import TaskForm from './TaskForm'
import TaskItem from './TaskItem'
import styles from './TaskList.module.css'

interface Props {
  status: TaskStatus
  empty: string
  /** Told about every successful load, so the page can show progress without fetching twice */
  onLoaded?: (tasks: Task[]) => void
  /** A shared list's tasks instead of the home list */
  listId?: string
}

/** How long a ticked task stays to show its check before it leaves the list */
const LEAVE_MS = 520

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * One list of the user's tasks, with edit, complete, reopen and delete.
 * Open tasks are grouped down a timeline by when they are due, or stacked by category once any task has one.
 * Each group folds away from its heading.
 */
export default function TaskList({ status, empty, onLoaded, listId }: Props) {
  const { version, changed } = useTasks()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set())
  const [collapsed, setCollapsed] = useState(loadCollapsed)
  const onLoadedRef = useRef(onLoaded)
  useEffect(() => {
    onLoadedRef.current = onLoaded
  }, [onLoaded])

  const load = useCallback(async () => {
    try {
      const list = await listTasks(status, listId)
      setTasks(list)
      setError(null)
      onLoadedRef.current?.(list)
    } catch (err) {
      setError((err as Error).message || 'Could not load your tasks')
    }
  }, [status, listId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the list
    void load()
  }, [load, version])

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch (err) {
      setError((err as Error).message || 'That did not work')
    } finally {
      changed()
    }
  }

  const removeLocally = (id: string) => {
    setTasks((list) => list && list.filter((x) => x.id !== id))
    setLeaving((s) => {
      const next = new Set(s)
      next.delete(id)
      return next
    })
  }

  const toggle = (t: Task) => {
    if (leaving.has(t.id)) return
    const waiting = t.status === 'OPEN' ? waitingOn(t) : []
    if (waiting.length && !confirm(`"${t.title}" is waiting on ${waiting.map((d) => `"${d.title}"`).join(', ')}, which ${waiting.length > 1 ? 'are' : 'is'} not done yet. Mark it done anyway?`)) return
    const action = () => (t.status === 'DONE' ? reopenTask(t.id) : completeTask(t.id))
    // Reopening, or no motion wanted: move it out of this list straight away
    if (t.status === 'DONE' || prefersReducedMotion()) {
      removeLocally(t.id)
      void run(action)
      return
    }
    // Ticking: let the check draw, then the task leaves and the reload confirms it
    setLeaving((s) => new Set(s).add(t.id))
    window.setTimeout(() => {
      removeLocally(t.id)
      void run(action)
    }, LEAVE_MS)
  }

  const remove = (t: Task) => {
    if (!confirm(`Delete "${t.title}"?`)) return
    removeLocally(t.id)
    void run(() => deleteTask(t.id))
  }

  const toggleStep = (t: Task, itemId: string) => {
    setTasks((list) =>
      list && list.map((x) => (x.id === t.id ? { ...x, checklist: x.checklist.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : x)),
    )
    void run(() => toggleChecklistItem(t.id, itemId))
  }

  useEffect(() => saveCollapsed(collapsed), [collapsed])

  const toggleGroup = (id: string) => setCollapsed((c) => toggled(c, id))

  const byCategory = !!tasks && status === 'OPEN' && usesCategories(tasks)

  const item = (t: Task) => (
    <TaskItem
      key={t.id}
      task={t}
      showCategory={!byCategory}
      showList={!listId}
      onChecklistToggle={toggleStep}
      completing={leaving.has(t.id)}
      onToggle={toggle}
      onEdit={setEditing}
      onDelete={remove}
    />
  )

  /** `key` is unique within this list; the saved id also says which list it is on */
  const group = (key: string, label: string, list: Task[], className = '') => {
    const id = `${listId ?? 'home'}:${key}`
    const open = !collapsed.has(id)
    return (
      <section key={key} className={`${styles.group} ${className}`} aria-label={label}>
        <h2 className={styles.groupHead}>
          <button type="button" className={styles.groupToggle} onClick={() => toggleGroup(id)} aria-expanded={open}>
            <span className={styles.groupLabel}>{label}</span>
            <span className={styles.count}>{list.length}</span>
            <ChevronDown className={styles.chevron} size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </h2>
        {open && <ul className={styles.list}>{list.map(item)}</ul>}
      </section>
    )
  }

  return (
    <>
      {error && <p className={styles.error}>{error}</p>}
      {tasks === null && !error && <p className={styles.muted}>Loading…</p>}
      {tasks && tasks.length === 0 && <p className={styles.empty}>{empty}</p>}

      {tasks && tasks.length > 0 && status === 'OPEN' && (
        <div className={styles.timeline}>
          {byCategory
            ? groupByCategory(tasks).map((g) => group(`category:${g.category ?? ''}`, g.label, g.tasks))
            : groupOpenTasks(tasks).map((g) => group(`date:${g.key}`, g.label, g.tasks, styles[g.key]))}
        </div>
      )}

      {tasks && tasks.length > 0 && status === 'DONE' && <ul className={styles.list}>{tasks.map(item)}</ul>}

      {editing && (
        <Dialog title="Edit task" onClose={() => setEditing(null)}>
          <TaskForm
              task={editing}
              submitLabel="Save"
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                await updateTask(editing.id, input)
                setEditing(null)
                changed()
              }}
            />
        </Dialog>
      )}
    </>
  )
}
