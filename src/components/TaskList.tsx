import { useCallback, useEffect, useState } from 'react'
import { useTasks } from '../context/TasksContext'
import { completeTask, deleteTask, listTasks, reopenTask, updateTask } from '../tasks/taskService'
import type { Task, TaskStatus } from '../tasks/types'
import TaskForm from './TaskForm'
import TaskItem from './TaskItem'
import styles from './TaskList.module.css'

interface Props {
  status: TaskStatus
  empty: string
}

/** One list of the user's tasks (open or done), with edit, complete, reopen and delete. */
export default function TaskList({ status, empty }: Props) {
  const { version, changed } = useTasks()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)

  const load = useCallback(async () => {
    try {
      setTasks(await listTasks(status))
      setError(null)
    } catch (err) {
      setError((err as Error).message || 'Could not load your tasks')
    }
  }, [status])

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

  const toggle = (t: Task) => {
    // Move it out of this list straight away; the reload confirms it
    setTasks((list) => list && list.filter((x) => x.id !== t.id))
    void run(() => (t.status === 'DONE' ? reopenTask(t.id) : completeTask(t.id)))
  }

  const remove = (t: Task) => {
    if (!confirm(`Delete "${t.title}"?`)) return
    setTasks((list) => list && list.filter((x) => x.id !== t.id))
    void run(() => deleteTask(t.id))
  }

  return (
    <>
      {error && <p className={styles.error}>{error}</p>}
      {tasks === null && !error && <p className={styles.muted}>Loading…</p>}
      {tasks && tasks.length === 0 && <p className={styles.muted}>{empty}</p>}
      {tasks && tasks.length > 0 && (
        <ul className={styles.list}>
          {tasks.map((t) => (
            <TaskItem key={t.id} task={t} onToggle={toggle} onEdit={setEditing} onDelete={remove} />
          ))}
        </ul>
      )}

      {editing && (
        <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Edit task">
            <h2 className={styles.dialogTitle}>Edit task</h2>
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
          </div>
        </div>
      )}
    </>
  )
}
