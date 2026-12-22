import { useState } from 'react'
import { Bell, Calendar, Link2, ListChecks, Pencil, Repeat, RotateCcw, Tag, Trash2, UserRound, Users } from 'lucide-react'
import { useLists } from '../context/ListsContext'
import { describeRepeat } from '../tasks/recurrence'
import { nextReminder, waitingOn, type Task } from '../tasks/types'
import { formatWhen, isOverdue } from '../tasks/time'
import styles from './TaskItem.module.css'

interface Props {
  task: Task
  onToggle: (task: Task) => void
  onEdit?: (task: Task) => void
  onDelete: (task: Task) => void
  /** Just ticked: the check draws before the task leaves the list */
  completing?: boolean
  /** Show the category, when the list is not already stacked by it */
  showCategory?: boolean
  /** Show which shared list it is on (not on that list's own page) */
  showList?: boolean
  onChecklistToggle?: (task: Task, itemId: string) => void
}

export default function TaskItem({
  task,
  onToggle,
  onEdit,
  onDelete,
  completing = false,
  showCategory = true,
  showList = true,
  onChecklistToggle,
}: Props) {
  const { listOf, nameOf } = useLists()
  const [stepsOpen, setStepsOpen] = useState(false)
  const stepsDone = task.checklist.filter((i) => i.done).length
  const list = listOf(task.listId)
  const assignee = nameOf(task.listId, task.assigneeId)
  const done = task.status === 'DONE'
  const checked = done || completing
  const overdue = !done && isOverdue(task.dueAt)
  const upcoming = done ? undefined : nextReminder(task)
  const waiting = done ? [] : waitingOn(task)
  // Reminders are sorted, so the ones after the next one are later
  const later = upcoming ? task.reminders.slice(task.reminders.indexOf(upcoming) + 1).filter((r) => !r.dismissedAt).length : 0

  return (
    <li className={`${styles.item} ${done ? styles.done : ''} ${completing ? styles.completing : ''}`}>
      <button
        className={styles.check}
        onClick={() => onToggle(task)}
        aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        aria-pressed={checked}
      >
        <svg className={styles.tick} width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" pathLength={1} />
        </svg>
      </button>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          {task.priority === 'HIGH' && !done && <span className={styles.high} title="High priority" />}
          <span className={styles.title}>{task.title}</span>
        </div>
        {task.notes && <p className={styles.notes}>{task.notes}</p>}
        <div className={styles.meta}>
          {task.checklist.length > 0 && (
            <button
              type="button"
              className={styles.steps}
              onClick={() => setStepsOpen((o) => !o)}
              aria-expanded={stepsOpen}
              title={stepsOpen ? 'Hide checklist' : 'Show checklist'}
            >
              <ListChecks size={14} strokeWidth={1.5} />
              {stepsDone}/{task.checklist.length}
            </button>
          )}
          {waiting.length > 0 && (
            <span className={styles.waiting} title="Not done yet">
              <Link2 size={14} strokeWidth={1.5} />
              Waiting on {waiting.map((d) => d.title).join(', ')}
            </span>
          )}
          {task.repeat && (
            <span>
              <Repeat size={14} strokeWidth={1.5} />
              {describeRepeat(task.repeat)}
            </span>
          )}
          {showList && list && (
            <span>
              <Users size={14} strokeWidth={1.5} />
              {list.name}
            </span>
          )}
          {assignee && (
            <span className={styles.assignee}>
              <UserRound size={14} strokeWidth={1.5} />
              {assignee}
            </span>
          )}
          {showCategory && task.category && (
            <span>
              <Tag size={14} strokeWidth={1.5} />
              {task.category}
            </span>
          )}
          {done && task.completedAt && <span>Done {formatWhen(task.completedAt)}</span>}
          {!done && task.dueAt && (
            <span className={overdue ? styles.overdue : undefined}>
              <Calendar size={14} strokeWidth={1.5} />
              {formatWhen(task.dueAt)}
            </span>
          )}
          {upcoming && (
            <span title={later ? `${later} more reminder${later > 1 ? 's' : ''} after this` : undefined}>
              <Bell size={14} strokeWidth={1.5} />
              {formatWhen(upcoming.remindAt)}
              {later > 0 && ` +${later}`}
            </span>
          )}
        </div>
        {stepsOpen && (
          <ul className={styles.checklist}>
            {task.checklist.map((i) => (
              <li key={i.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={i.done}
                    disabled={!onChecklistToggle}
                    onChange={() => onChecklistToggle?.(task, i.id)}
                  />
                  <span className={i.done ? styles.stepDone : undefined}>{i.title}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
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
