import type { Priority, Task } from './types'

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

export interface CategoryGroup {
  /** null for tasks without a category */
  category: string | null
  label: string
  tasks: Task[]
}

/** Earliest due first, undated last in their given order. */
function byDueDate(a: Task, b: Task): number {
  if (!a.dueAt || !b.dueAt) return (a.dueAt ? 0 : 1) - (b.dueAt ? 0 : 1)
  return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
}

const RANK: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }

/** Highest priority first, then earliest due, undated last. */
const byPriority = (a: Task, b: Task) => RANK[a.priority] - RANK[b.priority] || byDueDate(a, b)

/**
 * Open tasks stacked by category. The category holding the highest priority task comes first; equal ones go
 * by their nearest due date, those without any date last, then A to Z with "No category" at the end.
 * Within each category, tasks follow the same order: priority, then due date.
 */
export function groupByCategory(tasks: Task[]): CategoryGroup[] {
  const groups = new Map<string | null, Task[]>()
  for (const t of tasks) {
    const category = t.category || null
    groups.set(category, [...(groups.get(category) ?? []), t])
  }
  return [...groups.entries()]
    .map(([category, list]) => ({
      group: { category, label: category ?? 'No category', tasks: [...list].sort(byPriority) },
      rank: Math.min(...list.map((t) => RANK[t.priority])),
      nearest: [...list].sort(byDueDate)[0],
    }))
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        byDueDate(a.nearest, b.nearest) ||
        Number(a.group.category === null) - Number(b.group.category === null) ||
        a.group.label.localeCompare(b.group.label, undefined, { sensitivity: 'base' }),
    )
    .map(({ group }) => group)
}

/** Whether any task has a category, which switches the list to stacking by category. */
export const usesCategories = (tasks: Task[]) => tasks.some((t) => t.category)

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
