import { describe, expect, it } from 'vitest'
import { groupByCategory } from './groups'
import type { Priority, Task } from './types'

const task = (title: string, category: string | null, priority: Priority, dueAt: string | null = null): Task => ({
  id: title,
  title,
  notes: null,
  category,
  priority,
  status: 'OPEN',
  dueAt,
  reminders: [],
  dependsOn: [],
  repeat: null,
  checklist: [],
  listId: null,
  ownerId: 'me',
  assigneeId: null,
  completedAt: null,
  completedBy: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  version: 0,
})

const soon = '2026-12-25T09:00:00Z'
const later = '2026-12-30T09:00:00Z'
const labels = (tasks: Task[]) => groupByCategory(tasks).map((g) => g.label)

describe('groupByCategory', () => {
  it('puts the category with the highest priority task first, even without a due date', () => {
    expect(labels([task('a', 'Errands', 'LOW', soon), task('b', 'Home', 'MEDIUM', soon), task('c', 'Office', 'HIGH')])).toEqual([
      'Office',
      'Home',
      'Errands',
    ])
  })

  it('orders categories of equal priority by nearest due date, undated last', () => {
    expect(labels([task('a', 'Art', 'MEDIUM'), task('b', 'Bills', 'MEDIUM', later), task('c', 'Car', 'MEDIUM', soon)])).toEqual([
      'Car',
      'Bills',
      'Art',
    ])
  })

  it('uses the nearest date in the category, not the date of its top priority task', () => {
    const tasks = [task('a', 'Bills', 'HIGH', later), task('b', 'Car', 'HIGH'), task('c', 'Car', 'LOW', soon)]
    expect(labels(tasks)).toEqual(['Car', 'Bills'])
  })

  it('sorts equal categories A to Z, with "No category" after them', () => {
    expect(labels([task('a', null, 'LOW'), task('b', 'zoo', 'LOW'), task('c', 'Art', 'LOW')])).toEqual(['Art', 'zoo', 'No category'])
  })

  it('ranks tasks without a category by the same rule', () => {
    expect(labels([task('a', 'Home', 'LOW'), task('b', null, 'HIGH')])).toEqual(['No category', 'Home'])
  })

  it('sorts tasks inside a category by priority, then due date, undated last', () => {
    const tasks = [
      task('low', 'Home', 'LOW', soon),
      task('undated', 'Home', 'HIGH'),
      task('later', 'Home', 'HIGH', later),
      task('soon', 'Home', 'HIGH', soon),
    ]
    expect(groupByCategory(tasks)[0].tasks.map((t) => t.title)).toEqual(['soon', 'later', 'undated', 'low'])
  })
})
