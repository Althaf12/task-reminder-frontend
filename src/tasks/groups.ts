import type { Task } from './types'

export type GroupKey = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'none'

export interface TaskGroup {
  key: GroupKey
  label: string
  tasks: Task[]
}

const ORDER: { key: GroupKey; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'week', label: 'This week' },
  { key: 'later', label: 'Later' },
  { key: 'none', label: 'No date' },
]

/** Midnight at the start of the local day `offset` days from `now`. */
function dayStart(now: Date, offset = 0): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime()
}

function groupOf(task: Task, now: Date): GroupKey {
  if (!task.dueAt) return 'none'
  const due = new Date(task.dueAt).getTime()
  if (due < now.getTime()) return 'overdue'
  if (due < dayStart(now, 1)) return 'today'
  if (due < dayStart(now, 2)) return 'tomorrow'
  if (due < dayStart(now, 7)) return 'week'
  return 'later'
}

/**
 * Open tasks by when they are due, in local time: past due first, then today, tomorrow,
 * the rest of the next seven days, later, and tasks without a date. Empty groups are left out.
 * Dated tasks are earliest first; undated ones keep their order.
 */
export function groupOpenTasks(tasks: Task[], now: Date = new Date()): TaskGroup[] {
  const buckets = new Map<GroupKey, Task[]>(ORDER.map((g) => [g.key, []]))
  for (const t of tasks) buckets.get(groupOf(t, now))!.push(t)
  const byDue = (a: Task, b: Task) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()
  return ORDER.flatMap(({ key, label }) => {
    const list = buckets.get(key)!
    if (list.length === 0) return []
    return [{ key, label, tasks: key === 'none' ? list : [...list].sort(byDue) }]
  })
}

/**
 * Today's progress: tasks finished today, out of those plus open tasks due by the end of today
 * (overdue ones included, since they are still today's work).
 */
export function todayProgress(open: Task[], done: Task[], now: Date = new Date()): { done: number; total: number } {
  const start = dayStart(now)
  const end = dayStart(now, 1)
  const stillDue = open.filter((t) => t.dueAt && new Date(t.dueAt).getTime() < end).length
  const doneToday = done.filter((t) => {
    if (!t.completedAt) return false
    const at = new Date(t.completedAt).getTime()
    return at >= start && at < end
  }).length
  return { done: doneToday, total: stillDue + doneToday }
}
