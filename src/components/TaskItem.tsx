import { Bell, Calendar, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import type { Task } from '../tasks/types'
import { formatWhen, isOverdue } from '../tasks/time'
import styles from './TaskItem.module.css'

interface Props {
  task: Task
  onToggle: (task: Task) => void
  onEdit?: (task: Task) => void
  onDelete: (task: Task) => void
}

export default function TaskItem({ task, onToggle, onEdit, onDelete }: Props) {
  const done = task.status === 'DONE'
  const overdue = !done && isOverdue(task.dueAt)

  return (
    <li className={`${styles.item} ${done ? styles.done : ''}`}>
      <button
        className={styles.check}
        onClick={() => onToggle(task)}
        aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        aria-pressed={done}
      >
        {done && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          {task.priority === 'HIGH' && !done && <span className={styles.high} title="High priority" />}
          <span className={styles.title}>{task.title}</span>
        </div>
        {task.notes && <p className={styles.notes}>{task.notes}</p>}
        <div className={styles.meta}>
          {done && task.completedAt && <span>Done {formatWhen(task.completedAt)}</span>}
          {!done && task.dueAt && (
            <span className={overdue ? styles.overdue : undefined}>
              <Calendar size={14} strokeWidth={1.5} />
              {overdue ? 'Overdue · ' : ''}
              {formatWhen(task.dueAt)}
            </span>
          )}
          {!done && task.remindAt && (
            <span>
              <Bell size={14} strokeWidth={1.5} />
              {formatWhen(task.remindAt)}
            </span>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        {done ? (
          <button className={styles.iconBtn} onClick={() => onToggle(task)} aria-label="Reopen" title="Reopen">
            <RotateCcw size={16} strokeWidth={1.5} />
          </button>
        ) : (
          onEdit && (
            <button className={styles.iconBtn} onClick={() => onEdit(task)} aria-label="Edit" title="Edit">
              <Pencil size={16} strokeWidth={1.5} />
            </button>
          )
        )}
        <button className={styles.iconBtn} onClick={() => onDelete(task)} aria-label="Delete" title="Delete">
          <Trash2 size={16} strokeWidth={1.5} />
        </button>
      </div>
    </li>
  )
}
